import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import {
  createChatConversation,
  listChatConversations,
} from "@/lib/chat/service";

const CreateSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
  })
  .optional();

export async function GET() {
  try {
    const conversations = await listChatConversations();
    return NextResponse.json({ conversations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    const parsed = raw.trim()
      ? CreateSchema.parse(JSON.parse(raw))
      : undefined;
    const conversation = await createChatConversation(parsed?.title);
    return NextResponse.json({ conversation }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
