import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import { sealGmailToken } from "@/lib/gmail/token-vault";

const STATE_COOKIE = "kokomi_gmail_oauth_nonce";

function settingsRedirect(request: Request, result: string) {
  return NextResponse.redirect(new URL(`/settings?gmail=${result}`, request.url));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") || "";
  const secret = process.env.AUTH_SECRET?.trim();
  const clientId = process.env.AUTH_GOOGLE_ID?.trim();
  const clientSecret = process.env.AUTH_GOOGLE_SECRET?.trim();
  const jar = await cookies();
  const nonceCookie = jar.get(STATE_COOKIE)?.value;
  jar.set(STATE_COOKIE, "", { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax", path: "/api/gmail/callback", maxAge: 0 });

  if (!secret || !clientId || !clientSecret || !code || !nonceCookie) return settingsRedirect(request, "failed");
  const [payload, suppliedSignature] = state.split(".");
  if (!payload || !suppliedSignature) return settingsRedirect(request, "failed");
  const expectedSignature = createHmac("sha256", secret).update(payload).digest("base64url");
  const expected = Buffer.from(expectedSignature);
  const supplied = Buffer.from(suppliedSignature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return settingsRedirect(request, "failed");

  let stateData: { userId: string; nonce: string; expiresAt: number };
  try { stateData = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); }
  catch { return settingsRedirect(request, "failed"); }
  if (stateData.expiresAt < Date.now() || stateData.nonce !== nonceCookie) return settingsRedirect(request, "failed");

  let sessionUserId: string;
  try { sessionUserId = await getCurrentUserId(); }
  catch { return NextResponse.redirect(new URL("/login?callbackUrl=%2Fsettings", request.url)); }
  if (sessionUserId !== stateData.userId) return settingsRedirect(request, "failed");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: new URL("/api/gmail/callback", request.url).href,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!tokenResponse.ok) return settingsRedirect(request, "failed");
    const tokens = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; token_type?: string };
    if (!tokens.access_token || !tokens.refresh_token || !tokens.scope?.split(/\s+/).includes("https://www.googleapis.com/auth/gmail.send")) return settingsRedirect(request, "failed");

    const identityResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (!identityResponse.ok) return settingsRedirect(request, "failed");
    const identity = await identityResponse.json() as { sub?: string; email?: string; email_verified?: boolean };
    if (!identity.sub || !identity.email || !identity.email_verified) return settingsRedirect(request, "failed");

    const existing = await prisma.account.findUnique({ where: { provider_providerAccountId: { provider: "google-gmail", providerAccountId: identity.sub } }, select: { userId: true } });
    if (existing && existing.userId !== sessionUserId) return settingsRedirect(request, "wrong-account");
    await prisma.account.upsert({
      where: { provider_providerAccountId: { provider: "google-gmail", providerAccountId: identity.sub } },
      create: {
        userId: sessionUserId,
        type: "oauth",
        provider: "google-gmail",
        providerAccountId: identity.sub,
        access_token: sealGmailToken(tokens.access_token),
        refresh_token: sealGmailToken(tokens.refresh_token),
        expires_at: Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 3600),
        token_type: tokens.token_type ?? "Bearer",
        scope: tokens.scope,
        session_state: identity.email.toLowerCase(),
      },
      update: {
        access_token: sealGmailToken(tokens.access_token),
        refresh_token: sealGmailToken(tokens.refresh_token),
        expires_at: Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 3600),
        token_type: tokens.token_type ?? "Bearer",
        scope: tokens.scope,
        session_state: identity.email.toLowerCase(),
      },
    });
    return settingsRedirect(request, "connected");
  } catch (error) {
    console.error("Gmail OAuth connection failed", error);
    return settingsRedirect(request, "failed");
  }
}
