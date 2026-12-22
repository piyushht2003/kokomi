import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { gmailConnectionForUser, SEND_SCOPE } from "@/lib/gmail/google-api";

export async function GET() {
  try {
    const userId = await getCurrentUserId();
    const account = await gmailConnectionForUser(userId);
    return NextResponse.json({
      connected: Boolean(account?.scope?.split(/\s+/).includes(SEND_SCOPE)),
      email: account?.session_state ?? null,
    });
  } catch {
    return NextResponse.json({ error: "Sign in to check Gmail connection." }, { status: 401 });
  }
}
