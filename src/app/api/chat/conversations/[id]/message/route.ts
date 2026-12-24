import type { LinkedInIntelligenceReport } from "@/types/kokomi";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { handleChatTurn } from "@/lib/chat/orchestrator";
import { CHAT_ACTIONS } from "@/lib/chat/intent";
import {
  appendChatMessage,
  getChatConversationDetail,
} from "@/lib/chat/service";

const TurnSchema = z.object({
  message: z.string().max(16000).default(""),
  action: z.enum(CHAT_ACTIONS).optional(),
  url: z.string().optional(),
  manualDescription: z.string().optional(),
  screenshotBase64: z.string().max(4_500_000).optional(),
  screenshotMimeType: z.string().optional(),
  screenshotName: z.string().optional(),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  locationHint: z.string().optional(),
  posterName: z.string().optional(),
  posterRole: z.string().optional(),
  posterLinkedinUrl: z.string().optional(),
  officialApplyUrl: z.string().optional(),
  tone: z.enum(["concise", "professional", "short", "warm"]).optional(),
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
          let streamed = false;

          // A job ID alone cannot identify a user's private compatibility report.
          const reports = new Map<string, LinkedInIntelligenceReport>();
          for (const message of conv.messages) {
            if (message.role !== "assistant") continue;
            for (const item of message.attachments) {
              if (item.type === "linkedin_intelligence") reports.set(item.report.jobId, item.report);
            }
          }
          const turn = await handleChatTurn(
            { ...parsed, reports, message: userDisplayText },
            conv.context,
            isFirstMessage,
            conv.messages.map(({ role, content }) => ({ role, content })),
            (delta) => {
              streamed = true;
              controller.enqueue(formatSse("chunk", { delta }));
            }
          );

          // Workflow results arrive as a single chunk. Gemini replies stream as received.
          if (!streamed && turn.replyText) controller.enqueue(formatSse("chunk", { delta: turn.replyText }));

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
