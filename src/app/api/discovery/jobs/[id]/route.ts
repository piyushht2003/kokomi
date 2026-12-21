import { NextResponse } from "next/server";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { buildApplicationPrepPack } from "@/lib/application-assistant";
import { prisma } from "@/lib/db";
import { upsertCompanyTrustRecord } from "@/lib/discovery/company-trust";
import { hydrateOpportunity } from "@/lib/discovery/query-service";
import { lookupPublicRecruiterContacts } from "@/lib/discovery/recruiter-lookup";
import { reverifyOpportunityById } from "@/lib/discovery/reverify";
import { hydrateTrackedApplication } from "@/lib/applications-service";
import { getFullCandidateProfile } from "@/lib/profile-service";
import { getCurrentUserId } from "@/lib/current-user";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = await getCurrentUserId();
    const url = new URL(request.url);
    const forceReverify = url.searchParams.get("reverify") === "1";
    const includeRecruiter = url.searchParams.get("recruiter") === "1";

    const existing = await prisma.discoveredJob.findUnique({
      where: { id },
      select: {
        id: true,
        company: true,
        companyTrustId: true,
        officialApplicationUrl: true,
        companyCareerUrl: true,
        originalPlatform: true,
        fraudSignalsJson: true,
        lastReverifiedAt: true,
        verificationStatus: true,
      },
    });
    if (!existing) return jsonError("Discovered opportunity not found.", 404);

    // Ensure CompanyTrust exists
    if (!existing.companyTrustId) {
      let fraudSignals: string[] = [];
      try {
        const parsed = JSON.parse(existing.fraudSignalsJson);
        if (Array.isArray(parsed)) fraudSignals = parsed;
      } catch {
        fraudSignals = [];
      }
      const trustId = await upsertCompanyTrustRecord({
        companyName: existing.company,
        officialApplicationUrl: existing.officialApplicationUrl,
        companyCareerUrl: existing.companyCareerUrl,
        isOfficialAts: ["greenhouse", "lever", "ashby"].includes(
          existing.originalPlatform
        ),
        isOfficialCareerSite: ["amazon_jobs", "company_career"].includes(
          existing.originalPlatform
        ),
        fraudSignals,
      });
      await prisma.discoveredJob.update({
        where: { id },
        data: { companyTrustId: trustId },
      });
    }

    // Re-verify live before presentation if forced or stale (> 30 min) on VERIFIED jobs
    const staleThreshold = Date.now() - 30 * 60 * 1000;
    const shouldReverify =
      forceReverify ||
      (existing.verificationStatus === "VERIFIED" &&
        (!existing.lastReverifiedAt ||
          existing.lastReverifiedAt.getTime() < staleThreshold));

    if (shouldReverify) {
      await reverifyOpportunityById(id).catch(() => {});
    }

    const [profile, row, trackedRow] = await Promise.all([
      getFullCandidateProfile(),
      prisma.discoveredJob.findUnique({
        where: { id },
        include: {
          companyTrust: true,
          verificationLogs: {
            orderBy: { checkedAt: "desc" },
          },
        },
      }),
      prisma.trackedApplication.findFirst({
        where: { userId, discoveredJobId: id },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    if (!row) return jsonError("Discovered opportunity not found.", 404);

    const savedOpportunity = await prisma.userSavedOpportunity.findUnique({
      where: { userId_jobId: { userId, jobId: id } },
    });
    const opportunity = {
      ...hydrateOpportunity(row, profile),
      isSaved: Boolean(savedOpportunity),
      savedAt: savedOpportunity?.createdAt.toISOString() ?? null,
    };
    const prepPack = buildApplicationPrepPack(opportunity, profile);
    const recruiterLookup = includeRecruiter
      ? await lookupPublicRecruiterContacts(opportunity, row.description).catch(
          () => null
        )
      : null;

    return NextResponse.json({
      opportunity,
      prepPack,
      recruiterLookup,
      trackedApplication: trackedRow ? hydrateTrackedApplication(trackedRow) : null,
      verificationLogs: row.verificationLogs.map((l) => ({
        id: l.id,
        status: l.status,
        reason: l.reason,
        checkedAt: l.checkedAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
