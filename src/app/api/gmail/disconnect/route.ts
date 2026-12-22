import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import { gmailConnectionForUser } from "@/lib/gmail/google-api";
import { openGmailToken } from "@/lib/gmail/token-vault";

export async function DELETE() {
  try {
    const userId = await getCurrentUserId();
    const account = await gmailConnectionForUser(userId);
    if (account?.refresh_token) {
      try {
        await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token: openGmailToken(account.refresh_token) }),
          signal: AbortSignal.timeout(5_000),
          cache: "no-store",
        });
      } catch {
        // Deleting locally stored credentials still completes disconnect.
      }
    }
    await prisma.account.deleteMany({ where: { userId, provider: "google-gmail" } });
    return NextResponse.json({ connected: false });
  } catch {
    return NextResponse.json({ error: "Sign in to disconnect Gmail." }, { status: 401 });
  }
}
