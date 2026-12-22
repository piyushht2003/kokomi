import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/current-user";
import { getGmailAccessToken } from "@/lib/gmail/google-api";

const sendSchema = z.object({
  approved: z.literal(true),
  to: z.string().email().max(254),
  subject: z.string().trim().min(1).max(250).refine((value) => !/[\r\n]/.test(value)),
  body: z.string().trim().min(1).max(20_000),
});

export async function POST(request: Request) {
  let userId: string;
  try { userId = await getCurrentUserId(); }
  catch { return NextResponse.json({ error: "Sign in before sending email." }, { status: 401 }); }

  const parsed = sendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Review and approve a valid recipient, subject, and message first." }, { status: 400 });

  try {
    const token = await getGmailAccessToken(userId);
    const { to, subject, body } = parsed.data;
    const mime = [
      `To: ${to}`,
      `Subject: =?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 8bit",
      "",
      body,
    ].join("\r\n");
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw: Buffer.from(mime, "utf8").toString("base64url") }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (response.status === 401 || response.status === 403) return NextResponse.json({ error: "Google rejected Gmail access. Reconnect Gmail and check that the send permission is enabled." }, { status: 403 });
    if (!response.ok) return NextResponse.json({ error: "Gmail could not send the message. Your draft is still available." }, { status: 502 });
    const result = await response.json() as { id?: string; threadId?: string };
    return NextResponse.json({ sent: true, messageId: result.id ?? null, threadId: result.threadId ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gmail is unavailable.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
