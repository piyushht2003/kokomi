import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { handleChatTurn } from "@/lib/chat/orchestrator";
import {
  appendChatMessage,
  getChatConversationDetail,
} from "@/lib/chat/service";

const TurnSchema = z.object({
  message: z.string().max(12000).default(""),
  action: z
    .enum([
      "message",
      "paste_url",
      "resume_attached",
      "confirm_onboarding",
      "find_recruiter",
      "draft_email",
      "interview_prep",
      "track_application",
    ])
    .optional(),
  url: z.string().optional(),
  manualDescription: z.string().optional(),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  fileName: z.string().optional(),
  jobId: z.string().optional(),
  warnings: z.array(z.string()).optional(),
});

function formatSse(event: string, data: unknown): Uint8Array {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  return new TextEncoder().encode(payload);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const conv = await getChatConversationDetail(id);
    if (!conv) return jsonError("Conversation not found.", 404);

    const parsed = TurnSchema.parse(await request.json());
    const userDisplayText =
      parsed.message.trim() ||
      (parsed.action === "paste_url" && parsed.url
        ? `Inspect this job link: ${parsed.url}`
        : parsed.action === "resume_attached"
          ? `Attached resume: ${parsed.fileName || "Resume.pdf"}`
          : parsed.action === "confirm_onboarding"
            ? "Confirmed my profile & preferences — find matching roles"
            : "");

    if (!userDisplayText) {
      return jsonError("Please enter a message, job link, or attachment.", 400);
    }

    const isFirstMessage = conv.messages.length === 0;
    const userMessage = await appendChatMessage({
      conversationId: id,
      role: "user",
      content: userDisplayText,
    });

    const stream = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(formatSse("user_message", { userMessage }));

          const turn = await handleChatTurn(
            { ...parsed, message: userDisplayText },
            conv.context,
            isFirstMessage
          );

          // Progressive token chunking for clean ChatGPT-style streaming UX
          const tokens = turn.replyText.split(/(\s+)/);
          const batchSize = 4;
          for (let i = 0; i < tokens.length; i += batchSize) {
            const delta = tokens.slice(i, i + batchSize).join("");
            if (delta) {
              controller.enqueue(formatSse("chunk", { delta }));
              await new Promise((r) => setTimeout(r, 14));
            }
          }

          const assistantMessage = await appendChatMessage({
            conversationId: id,
            role: "assistant",
            content: turn.replyText,
            attachments: turn.attachments,
            nextTitle: turn.suggestedTitle,
            nextContext: turn.nextContext,
          });

          const updatedConversation = await getChatConversationDetail(id);
          controller.enqueue(
            formatSse("done", {
              assistantMessage,
              conversation: updatedConversation,
            })
          );
          controller.close();
        } catch (err) {
          controller.enqueue(
            formatSse("error", {
              error:
                err instanceof Error
                  ? err.message
                  : "Assistant failed to process this turn.",
            })
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
