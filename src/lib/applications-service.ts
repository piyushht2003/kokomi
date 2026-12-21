import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";
import type {
  ApplicationEvent,
  ApplicationPrepPack,
  TrackedApplicationItem,
  TrackedApplicationStatus,
} from "@/types/kokomi";

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function hydrateTrackedApplication(
  row: Awaited<ReturnType<typeof prisma.trackedApplication.findMany>>[number]
): TrackedApplicationItem {
  return {
    id: row.id,
    discoveredJobId: row.discoveredJobId ?? null,
    title: row.title,
    company: row.company,
    location: row.location,
    applicationUrl: row.applicationUrl,
    recruiterName: row.recruiterName,
    recruiterEmail: row.recruiterEmail,
    recruiterSource: row.recruiterSource,
    status: (row.status as TrackedApplicationStatus) || "Preparing",
    submissionConfirmed: row.submissionConfirmed,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    deadline: row.deadline ? row.deadline.toISOString() : null,
    followUpDate: row.followUpDate ? row.followUpDate.toISOString() : null,
    followUpDone: row.followUpDone,
    notes: row.notes,
    prepData: safeParseJson<Partial<ApplicationPrepPack>>(row.prepDataJson, {}),
    history: safeParseJson<ApplicationEvent[]>(row.historyJson, []),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listTrackedApplications(): Promise<TrackedApplicationItem[]> {
  const userId = await getCurrentUserId();
  const rows = await prisma.trackedApplication.findMany({
    where: { userId },
    orderBy: [{ updatedAt: "desc" }],
  });
  return rows.map(hydrateTrackedApplication);
}
