import { createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";

const STATE_COOKIE = "kokomi_gmail_oauth_nonce";

function sign(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export async function GET(request: Request) {
  const clientId = process.env.AUTH_GOOGLE_ID?.trim();
  const secret = process.env.AUTH_SECRET?.trim();
  if (!clientId || !process.env.AUTH_GOOGLE_SECRET?.trim() || !secret) {
    return NextResponse.redirect(new URL("/settings?gmail=unavailable", request.url));
  }

  let userId: string;
  try { userId = await getCurrentUserId(); }
  catch { return NextResponse.redirect(new URL("/login?callbackUrl=%2Fsettings", request.url)); }

  const nonce = randomBytes(24).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ userId, nonce, expiresAt: Date.now() + 10 * 60_000 })).toString("base64url");
  const state = `${payload}.${sign(payload, secret)}`;
  const jar = await cookies();
  jar.set(STATE_COOKIE, nonce, { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax", path: "/api/gmail/callback", maxAge: 600 });

  const callback = new URL("/api/gmail/callback", request.url);
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callback.href,
    response_type: "code",
    scope: "openid email https://www.googleapis.com/auth/gmail.send",
    access_type: "offline",
    prompt: "consent select_account",
    include_granted_scopes: "true",
    state,
  }).toString();
  return NextResponse.redirect(authorize);
}
