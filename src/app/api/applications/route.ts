import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { listTrackedApplications, hydrateTrackedApplication } from "@/lib/applications-service";
import { buildApplicationPrepPack } from "@/lib/application-assistant";
import { prisma } from "@/lib/db";
import { hydrateOpportunity } from "@/lib/discovery/query-service";
import { getFullCandidateProfile } from "@/lib/profile-service";
import { getCurrentUserId } from "@/lib/current-user";

const createApplicationSchema = z.object({
  discoveredJobId: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  company: z.string().min(1).optional(),
  location: z.string().optional(),
  applicationUrl: z.string().optional(),
  status: z
    .enum(["Preparing", "ReadyToSubmit", "Submitted", "Interview", "Offer", "Rejected"])
    .optional(),
  confirmSubmission: z.boolean().optional(),
  deadline: z.string().nullable().optional(),
  followUpDate: z.string().nullable().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  try {
    const applications = await listTrackedApplications();
    return NextResponse.json({ applications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getCurrentUserId();
    const parsed = createApplicationSchema.parse(await request.json());
    const profile = await getFullCandidateProfile();

    // Never claim submitted unless user explicitly confirms submission
    const requestedStatus = parsed.status ?? "Preparing";
    const wantsSubmittedState = ["Submitted", "Interview", "Offer", "Rejected"].includes(
      requestedStatus
    );
    if (wantsSubmittedState && parsed.confirmSubmission !== true) {
      return jsonError(
        "Explicit user confirmation (confirmSubmission: true) is required before marking an application as Submitted.",
        400
      );
    }

    let title = parsed.title?.trim() || "";
    let company = parsed.company?.trim() || "";
    let location = parsed.location?.trim() || "";
    let applicationUrl = parsed.applicationUrl?.trim() || "";
    let prepDataJson = "{}";

    if (parsed.discoveredJobId) {
      const existing = await prisma.trackedApplication.findFirst({
        where: { userId, discoveredJobId: parsed.discoveredJobId },
      });
      if (existing) {
        return NextResponse.json({
          application: hydrateTrackedApplication(existing),
          alreadyTracked: true,
        });
      }

      const jobRow = await prisma.discoveredJob.findUnique({
        where: { id: parsed.discoveredJobId },
        include: { companyTrust: true },
      });
      if (!jobRow) {
        return jsonError("Referenced discovered opportunity does not exist.", 404);
      }

      const opp = hydrateOpportunity(jobRow, profile);
      const prepPack = buildApplicationPrepPack(opp, profile);
      title = opp.title;
      company = opp.company;
      location = opp.location;
      applicationUrl = prepPack.officialDestinationUrl;
      prepDataJson = JSON.stringify(prepPack);
    }

    if (!title || !company) {
      return jsonError("Both title and company are required.", 400);
    }

    const now = new Date();
    const initialHistory = [
      {
        id: `evt-${now.getTime()}`,
        date: now.toISOString(),
        label:
          parsed.confirmSubmission && wantsSubmittedState
            ? `User confirmed submission (${requestedStatus})`
            : `Application preparation workspace created (${requestedStatus})`,
        note: parsed.notes?.trim() || undefined,
      },
    ];

    const created = await prisma.trackedApplication.create({
      data: {
        userId,
        discoveredJobId: parsed.discoveredJobId ?? null,
        title,
        company,
        location,
        applicationUrl,
        status: requestedStatus,
        submissionConfirmed: Boolean(parsed.confirmSubmission && wantsSubmittedState),
        submittedAt:
          parsed.confirmSubmission && wantsSubmittedState ? now : null,
        deadline: parsed.deadline ? new Date(parsed.deadline) : null,
        followUpDate: parsed.followUpDate
          ? new Date(parsed.followUpDate)
          : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        notes: parsed.notes?.trim() || "",
        prepDataJson,
        historyJson: JSON.stringify(initialHistory),
      },
    });

    return NextResponse.json(
      { application: hydrateTrackedApplication(created) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
