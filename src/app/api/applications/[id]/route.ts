import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { hydrateTrackedApplication } from "@/lib/applications-service";
import { prisma } from "@/lib/db";
import type { ApplicationEvent } from "@/types/kokomi";
import { getCurrentUserId } from "@/lib/current-user";

const patchSchema = z.object({
  status: z
    .enum(["Preparing", "ReadyToSubmit", "Submitted", "Interview", "Offer", "Rejected"])
    .optional(),
  confirmSubmission: z.boolean().optional(),
  deadline: z.string().nullable().optional(),
  followUpDate: z.string().nullable().optional(),
  followUpDone: z.boolean().optional(),
  notes: z.string().optional(),
  recruiterName: z.string().optional(),
  recruiterEmail: z.string().optional(),
  recruiterSource: z.string().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = await getCurrentUserId();
    const existing = await prisma.trackedApplication.findFirst({ where: { id, userId } });
    if (!existing) return jsonError("Tracked application not found.", 404);

    const parsed = patchSchema.parse(await request.json());
    const nextStatus = parsed.status ?? existing.status;
    const requiresSubmissionConfirm = [
      "Submitted",
      "Interview",
      "Offer",
      "Rejected",
    ].includes(nextStatus);

    const confirmedNow = existing.submissionConfirmed || parsed.confirmSubmission === true;
    if (requiresSubmissionConfirm && !confirmedNow) {
      return jsonError(
        "Explicit submission confirmation (confirmSubmission: true) is required before changing status to Submitted, Interview, Offer, or Rejected.",
        400
      );
    }

    let history: ApplicationEvent[] = [];
    try {
      const h = JSON.parse(existing.historyJson);
      if (Array.isArray(h)) history = h;
    } catch {
      history = [];
    }

    const now = new Date();
    if (parsed.status && parsed.status !== existing.status) {
      history = [
        {
          id: `evt-${now.getTime()}`,
          date: now.toISOString(),
          label: parsed.confirmSubmission
            ? `User confirmed submission & updated status to ${parsed.status}`
            : `Updated status from ${existing.status} to ${parsed.status}`,
        },
        ...history,
      ];
    }

    const updated = await prisma.trackedApplication.update({
      where: { id },
      data: {
        status: nextStatus,
        submissionConfirmed: confirmedNow,
        submittedAt:
          confirmedNow && !existing.submittedAt
            ? now
            : existing.submittedAt,
        deadline:
          parsed.deadline !== undefined
            ? parsed.deadline
              ? new Date(parsed.deadline)
              : null
            : existing.deadline,
        followUpDate:
          parsed.followUpDate !== undefined
            ? parsed.followUpDate
              ? new Date(parsed.followUpDate)
              : null
            : existing.followUpDate,
        followUpDone:
          parsed.followUpDone !== undefined
            ? parsed.followUpDone
            : existing.followUpDone,
        notes: parsed.notes !== undefined ? parsed.notes : existing.notes,
        recruiterName:
          parsed.recruiterName !== undefined
            ? parsed.recruiterName
            : existing.recruiterName,
        recruiterEmail:
          parsed.recruiterEmail !== undefined
            ? parsed.recruiterEmail
            : existing.recruiterEmail,
        recruiterSource:
          parsed.recruiterSource !== undefined
            ? parsed.recruiterSource
            : existing.recruiterSource,
        historyJson: JSON.stringify(history),
      },
    });

    return NextResponse.json({
      application: hydrateTrackedApplication(updated),
    });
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
    await prisma.trackedApplication.deleteMany({ where: { id, userId } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
