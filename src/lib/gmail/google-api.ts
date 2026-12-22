import { prisma } from "@/lib/db";
import { openGmailToken, sealGmailToken } from "@/lib/gmail/token-vault";

const SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

export async function gmailConnectionForUser(userId: string) {
  return prisma.account.findFirst({ where: { userId, provider: "google-gmail" } });
}

export async function getGmailAccessToken(userId: string): Promise<string> {
  const account = await gmailConnectionForUser(userId);
  if (!account || !account.scope?.split(/\s+/).includes(SEND_SCOPE)) throw new Error("Gmail is not connected. Connect Gmail in Settings first.");
  if (!account.access_token) throw new Error("Gmail access expired. Reconnect Gmail in Settings.");

  const now = Math.floor(Date.now() / 1000);
  if (account.expires_at && account.expires_at > now + 60) return openGmailToken(account.access_token);
  if (!account.refresh_token) throw new Error("Gmail access expired. Reconnect Gmail in Settings.");

  const refreshToken = openGmailToken(account.refresh_token);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_GOOGLE_ID || "",
      client_secret: process.env.AUTH_GOOGLE_SECRET || "",
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Gmail access expired. Reconnect Gmail in Settings.");
  const tokens = await response.json() as { access_token?: string; expires_in?: number; refresh_token?: string };
  if (!tokens.access_token) throw new Error("Google did not return a Gmail access token.");
  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: sealGmailToken(tokens.access_token),
      ...(tokens.refresh_token ? { refresh_token: sealGmailToken(tokens.refresh_token) } : {}),
      expires_at: now + (tokens.expires_in ?? 3600),
    },
  });
  return tokens.access_token;
}

export { SEND_SCOPE };
