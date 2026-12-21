import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";
import type {
  CandidateProfile,
  ChatAttachment,
  ChatConversationContext,
  ChatConversationDetail,
  ChatConversationSummary,
  ChatMessageItem,
  OnboardingPreferenceGap,
} from "@/types/kokomi";

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function computeOnboardingGaps(profile: CandidateProfile): {
  unconfirmedCount: number;
  missingPreferences: OnboardingPreferenceGap[];
} {
  const unconfirmedCount =
    (!profile.personalConfirmed && Boolean(profile.fullName || profile.email)
      ? 1
      : 0) +
    profile.skills.filter((s) => !s.confirmed).length +
    profile.education.filter((e) => !e.confirmed).length +
    profile.experience.filter((e) => !e.confirmed).length +
    profile.projects.filter((p) => !p.confirmed).length;

  const missingPreferences: OnboardingPreferenceGap[] = [];
  if (!profile.experienceConfirmed || profile.yearsExperience === null) {
    missingPreferences.push("experienceConfirmation");
  }
  if (!profile.jobPreferences.confirmed || profile.jobPreferences.preferredTitles.length === 0) {
    missingPreferences.push("preferredTitles");
  }
  if (
    !profile.jobPreferences.confirmed ||
    profile.jobPreferences.preferredLocations.length === 0
  ) {
    missingPreferences.push("preferredLocations");
  }
  if (!profile.jobPreferences.confirmed || profile.jobPreferences.workModes.length === 0) {
    missingPreferences.push("workModes");
  }
  if (!profile.jobPreferences.confirmed || !profile.jobPreferences.experienceLevel) {
    missingPreferences.push("experienceLevel");
  }
  if (
    profile.education.length === 0 ||
    !profile.education.some((e) => e.confirmed)
  ) {
    missingPreferences.push("education");
  }

  return { unconfirmedCount, missingPreferences };
}

export async function listChatConversations(): Promise<ChatConversationSummary[]> {
  const userId = await getCurrentUserId();
  const rows = await prisma.chatConversation.findMany({
    where: { userId, messages: { some: {} } },
    orderBy: { updatedAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    take: 50,
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lastMessagePreview: row.messages[0]?.content.slice(0, 90) || "",
  }));
}

export async function createChatConversation(
  title = "New job search"
): Promise<ChatConversationDetail> {
  const userId = await getCurrentUserId();
  const created = await prisma.chatConversation.create({
    data: {
      userId,
      title: title.trim() || "New job search",
      contextJson: JSON.stringify({
        lastShownJobIds: [],
        focusedJobId: null,
        pendingManualUrl: null,
        onboardingPending: false,
      } satisfies ChatConversationContext),
    },
  });

  return {
    id: created.id,
    title: created.title,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
    context: {
      lastShownJobIds: [],
      focusedJobId: null,
      pendingManualUrl: null,
      onboardingPending: false,
    },
    messages: [],
  };
}

export async function getChatConversationDetail(
  id: string
): Promise<ChatConversationDetail | null> {
  const userId = await getCurrentUserId();
  const row = await prisma.chatConversation.findFirst({
    where: { id, userId },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!row) return null;

  const context = safeJson<ChatConversationContext>(row.contextJson, {
    lastShownJobIds: [],
    focusedJobId: null,
    pendingManualUrl: null,
    onboardingPending: false,
  });

  const messages: ChatMessageItem[] = row.messages.map((m) => ({
    id: m.id,
    conversationId: m.conversationId,
    role: m.role === "user" ? "user" : "assistant",
    content: m.content,
    attachments: safeJson<ChatAttachment[]>(m.attachmentsJson, []),
    createdAt: m.createdAt.toISOString(),
  }));

  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    context,
    messages,
  };
}

export async function appendChatMessage(params: {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  attachments?: ChatAttachment[];
  nextTitle?: string;
  nextContext?: ChatConversationContext;
}): Promise<ChatMessageItem> {
  const userId = await getCurrentUserId();
  const ownedConversation = await prisma.chatConversation.findFirst({ where: { id: params.conversationId, userId }, select: { id: true } });
  if (!ownedConversation) throw new Error("Conversation not found.");
  const created = await prisma.chatMessage.create({
    data: {
      conversationId: params.conversationId,
      role: params.role,
      content: params.content,
      attachmentsJson: JSON.stringify(params.attachments ?? []),
    },
  });

  await prisma.chatConversation.update({
    where: { id: params.conversationId },
    data: {
      ...(params.nextTitle ? { title: params.nextTitle } : {}),
      ...(params.nextContext
        ? { contextJson: JSON.stringify(params.nextContext) }
        : {}),
      updatedAt: new Date(),
    },
  });

  return {
    id: created.id,
    conversationId: created.conversationId,
    role: params.role,
    content: created.content,
    attachments: params.attachments ?? [],
    createdAt: created.createdAt.toISOString(),
  };
}
