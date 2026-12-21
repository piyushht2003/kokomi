import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { getChatConversationDetail } from "@/lib/chat/service";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";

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
    const userId = await getCurrentUserId();
    const parsed = PatchSchema.parse(await request.json());
    const updated = await prisma.chatConversation.updateMany({
      where: { id, userId },
      data: { title: parsed.title },
    });
    if (!updated.count) return jsonError("Conversation not found.", 404);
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
    const userId = await getCurrentUserId();
    const deleted = await prisma.chatConversation.deleteMany({ where: { id, userId } });
    return NextResponse.json({ deleted: deleted.count > 0 });
  } catch (err) {
    return handleApiError(err);
  }
}
