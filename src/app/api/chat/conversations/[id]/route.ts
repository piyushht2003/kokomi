import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { getChatConversationDetail } from "@/lib/chat/service";
import { prisma } from "@/lib/db";

const PatchSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const conversation = await getChatConversationDetail(id);
    if (!conversation) return jsonError("Conversation not found.", 404);
    return NextResponse.json({ conversation });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = PatchSchema.parse(await request.json());
    await prisma.chatConversation.update({
      where: { id },
      data: { title: parsed.title },
    });
    const conversation = await getChatConversationDetail(id);
    if (!conversation) return jsonError("Conversation not found.", 404);
    return NextResponse.json({ conversation });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.chatConversation.delete({ where: { id } }).catch(() => null);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
