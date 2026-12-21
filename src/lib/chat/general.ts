import { AiServiceError, generateConversation, type AiMessage } from '../ai/conversation-service';

export type ConversationMessage = AiMessage;

export async function respondGenerally(
  message: string,
  history: ConversationMessage[] = [],
  options: { context?: Record<string, unknown>; onText?: (delta: string) => void } = {}
): Promise<string> {
  try {
    const result = await generateConversation({
      messages: [...history, { role: 'user', content: message }],
      context: options.context,
      onText: options.onText,
    });
    return result.text;
  } catch (error) {
    return error instanceof AiServiceError ? error.message : 'The AI provider is temporarily unavailable. Please try again.';
  }
}
