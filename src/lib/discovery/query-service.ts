import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";
import {
  hydrateCompanyTrust,
  upsertCompanyTrustRecord,
} from "@/lib/discovery/company-trust";
import {
  evaluateCandidateEligibility,
  evaluateFresherRadarVisibility,
  scoreCandidateRelevance,
} from "@/lib/discovery/eligibility";
import { evaluateOpportunityQualification } from "@/lib/discovery/qualification";
import { ensureDiscoverySetup } from "@/lib/discovery/sync-engine";
import { getFullCandidateProfile } from "@/lib/profile-service";
import type {
  CandidateProfile,
  CompanyTrustInfo,
  DiscoveredOpportunity,
  DiscoveryAlertItem,
  DiscoveryPlatform,
  DiscoveryScheduleConfig,
  DiscoverySourceStatusItem,
  FresherRadarVisibilityState,
  JobLegitimacyStatus,
  SourceReference,
  WatchlistCompanyItem,
} from "@/types/kokomi";

function safeParseArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

type DbJobWithTrust = Awaited<
  ReturnType<typeof prisma.discoveredJob.findMany<{ include: { companyTrust: true } }>>
>[number];

export function hydrateOpportunity(
  row: DbJobWithTrust,
  profile: CandidateProfile
): DiscoveredOpportunity {
  const companyTrust: CompanyTrustInfo | null = row.companyTrust
    ? hydrateCompanyTrust(row.companyTrust)
    : null;

  const base = {
    id: row.id,
    dedupeKey: row.dedupeKey,
    title: row.title,
    company: row.company,
    description: row.description,
    category: row.category,
    requiredSkills: safeParseArray<string>(row.requiredSkillsJson),
    preferredSkills: safeParseArray<string>(row.preferredSkillsJson),
    location: row.location,
    workArrangement:
      (row.workArrangement as DiscoveredOpportunity["workArrangement"]) ||
      "Unspecified",
    employmentType: row.employmentType,
    experienceRequirements: row.experienceRequirements,
    minYearsExperience: row.minYearsExperience ?? null,
    maxYearsExperience: row.maxYearsExperience ?? null,
    isFresherDrive: row.isFresherDrive,
    fresherCampaignName: row.fresherCampaignName,
    eligibleBatches: safeParseArray<string>(row.eligibleBatchesJson),
    educationRequirements: row.educationRequirements,
    minGradeRequirement: row.minGradeRequirement,
    backlogPolicy: row.backlogPolicy,
    gapPolicy: row.gapPolicy,
    agePolicy: row.agePolicy,
    registrationWindow: row.registrationWindow,
    otherConditions: row.otherConditions,
    salary: row.salary,
    originalAnnouncementUrl: row.originalAnnouncementUrl,
    originalPlatform: row.originalPlatform as DiscoveryPlatform,
    authorHandle: row.authorHandle,
    authorName: row.authorName,
    officialApplicationUrl: row.officialApplicationUrl,
    companyCareerUrl: row.companyCareerUrl,
    postedAt: row.postedAt ? row.postedAt.toISOString() : null,
    discoveredAt: row.discoveredAt.toISOString(),
    lastVerifiedAt: row.lastVerifiedAt.toISOString(),
    verificationStatus:
      (row.verificationStatus as JobLegitimacyStatus) || "NEEDS_VERIFICATION",
    verificationNotes: row.verificationNotes,
    fraudSignals: safeParseArray<string>(row.fraudSignalsJson),
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    isActive: row.isActive,
    sourceReferences: safeParseArray<SourceReference>(row.sourceReferencesJson),
    isSaved: row.isSaved,
    savedAt: row.savedAt ? row.savedAt.toISOString() : null,
    lastReverifiedAt: row.lastReverifiedAt
      ? row.lastReverifiedAt.toISOString()
      : null,
    destinationHttpStatus: row.destinationHttpStatus ?? null,
    destinationFinalUrl: row.destinationFinalUrl || "",
    destinationCheckedAt: row.destinationCheckedAt
      ? row.destinationCheckedAt.toISOString()
      : null,
  };

  const relevance = scoreCandidateRelevance(base, profile);
  const eligibility = evaluateCandidateEligibility(base, profile);
  const qualification = evaluateOpportunityQualification(base, profile, {
    relevance,
    eligibility,
  });

  return {
    ...base,
    indiaCompatibility: qualification.indiaCompatibility,
    indiaEligibilityReason: qualification.indiaReason,
    qualificationPassed: qualification.qualified,
    exclusionReasons: qualification.exclusionReasons,
    companyTrust,
    relevanceScore: relevance.score,
    relevanceReasons: relevance.reasons,
    matchedSkills: relevance.matchedSkills,
    missingSkills: relevance.missingSkills,
    eligibility,
  };
}

export interface DiscoveryExclusionSummary {
  totalDiscovered: number;
  qualifiedCount: number;
  excludedCount: number;
  reasonsBreakdown: {
    outsideIndiaOrRemoteRestricted: number;
    unverifiedSource: number;
    suspiciousFlagged: number;
    closedOrExpired: number;
    eligibilityMismatch: number;
    profileUnconfirmedOrLowMatch: number;
  };
}

export interface DiscoveryDashboardPayload {
  /** Normal opportunity feed: ONLY backend-qualified opportunities passing all mandatory checks. */
  opportunities: DiscoveredOpportunity[];
  /** Transparent audit list of excluded opportunities with exact backend rejection reasons. */
  excludedOpportunities: DiscoveredOpportunity[];
  /** Saved jobs (including qualification status if previously saved). */
  savedOpportunities: DiscoveredOpportunity[];
  exclusionSummary: DiscoveryExclusionSummary;
  radarVisibility: FresherRadarVisibilityState;
  watchlist: WatchlistCompanyItem[];
  sources: DiscoverySourceStatusItem[];
  alerts: DiscoveryAlertItem[];
  schedule: DiscoveryScheduleConfig;
  counts: {
    all: number;
    fresherRadar: number;
    official: number;
    saved: number;
    verified: number;
    needsVerification: number;
    suspicious: number;
    totalDiscovered: number;
    excluded: number;
  };
}

/**
 * Ensures any legacy rows without a CompanyTrust link get evaluated and linked cleanly.
 */
async function backfillMissingCompanyTrust(): Promise<void> {
  const unlinked = await prisma.discoveredJob.findMany({
    where: { companyTrustId: null },
    select: {
      id: true,
      company: true,
      officialApplicationUrl: true,
      companyCareerUrl: true,
      originalPlatform: true,
      fraudSignalsJson: true,
    },
    take: 60,
  });

  for (const job of unlinked) {
    const fraudSignals = safeParseArray<string>(job.fraudSignalsJson);
    const isAts = ["greenhouse", "lever", "ashby"].includes(job.originalPlatform);
    const isCareer = ["amazon_jobs", "company_career"].includes(job.originalPlatform);
    const trustId = await upsertCompanyTrustRecord({
      companyName: job.company,
      officialApplicationUrl: job.officialApplicationUrl,
      companyCareerUrl: job.companyCareerUrl,
      isOfficialAts: isAts,
      isOfficialCareerSite: isCareer,
      fraudSignals,
    });
    await prisma.discoveredJob.update({
      where: { id: job.id },
      data: { companyTrustId: trustId },
    });
  }
}

export async function getDiscoveryWorkspaceData(): Promise<DiscoveryDashboardPayload> {
  const userId = await getCurrentUserId();
  await ensureDiscoverySetup();
  await backfillMissingCompanyTrust();

  const [profile, rows, savedRows, watchlistRows, sourceRows, alertRows, configRow] =
    await Promise.all([
      getFullCandidateProfile(),
      prisma.discoveredJob.findMany({
        include: { companyTrust: true },
        orderBy: [{ discoveredAt: "desc" }],
        take: 400,
      }),
      prisma.userSavedOpportunity.findMany({ where: { userId } }),
      prisma.watchlistCompany.findMany({
        orderBy: [{ isFresherTarget: "desc" }, { name: "asc" }],
      }),
      prisma.discoverySourceState.findMany({
        orderBy: [{ category: "asc" }, { displayName: "asc" }],
      }),
      prisma.discoveryAlert.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.discoveryConfig.findUnique({ where: { id: "default" } }),
    ]);

  const radarVisibility = evaluateFresherRadarVisibility(profile);
  const savedByJobId = new Map(savedRows.map((saved) => [saved.jobId, saved.createdAt]));
  const hydratedAll = rows.map((row) => {
    const opportunity = hydrateOpportunity(row, profile);
    const savedAt = savedByJobId.get(row.id);
    return { ...opportunity, isSaved: Boolean(savedAt), savedAt: savedAt?.toISOString() ?? null };
  });

  // Persist latest qualification snapshot in DB asynchronously/cleanly when changed
  const staleUpdates = hydratedAll.filter((o, idx) => {
    const row = rows[idx];
    return (
      row.qualificationPassed !== o.qualificationPassed ||
      row.indiaCompatibility !== o.indiaCompatibility
    );
  });
  if (staleUpdates.length > 0) {
    await prisma.$transaction(
      staleUpdates.slice(0, 120).map((o) =>
        prisma.discoveredJob.update({
          where: { id: o.id },
          data: {
            qualificationPassed: o.qualificationPassed,
            indiaCompatibility: o.indiaCompatibility,
            indiaEligibilityReason: o.indiaEligibilityReason,
            exclusionReasonsJson: JSON.stringify(o.exclusionReasons),
          },
        })
      )
    );
  }

  // Strict Backend Feed Policy: normal feed contains ONLY qualified opportunities
  const qualifiedOpportunities = hydratedAll
    .filter((o) => o.qualificationPassed)
    .sort((a, b) => b.relevanceScore - a.relevanceScore);

  const excludedOpportunities = hydratedAll.filter((o) => !o.qualificationPassed);
  const savedOpportunities = hydratedAll.filter((o) => o.isSaved);

  const reasonsBreakdown = {
    outsideIndiaOrRemoteRestricted: excludedOpportunities.filter((o) =>
      o.exclusionReasons.some(
        (r) =>
          r.includes("Outside preferred Indian") ||
          r.includes("outside India") ||
          r.includes("without explicit Worldwide or India") ||
          r.includes("Work arrangement")
      )
    ).length,
    unverifiedSource: excludedOpportunities.filter((o) =>
      o.exclusionReasons.some((r) => r.includes("Unverified source"))
    ).length,
    suspiciousFlagged: excludedOpportunities.filter((o) =>
      o.exclusionReasons.some((r) => r.includes("SUSPICIOUS"))
    ).length,
    closedOrExpired: excludedOpportunities.filter((o) =>
      o.exclusionReasons.some(
        (r) =>
          r.includes("closed") ||
          r.includes("expired") ||
          r.includes("HTTP 404") ||
          r.includes("HTTP 410")
      )
    ).length,
    eligibilityMismatch: excludedOpportunities.filter((o) =>
      o.exclusionReasons.some(
        (r) =>
          r.includes("Eligibility mismatch") || r.includes("Seniority mismatch")
      )
    ).length,
    profileUnconfirmedOrLowMatch: excludedOpportunities.filter((o) =>
      o.exclusionReasons.some(
        (r) =>
          r.includes("Confirm your experience") ||
          r.includes("No confirmed skill match") ||
          r.includes("Irrelevant role function")
      )
    ).length,
  };

  // Rule 2 & 3 & 6: Enforce Fresher Radar visibility in backend logic
  const radarEligibleQualified = radarVisibility.visible
    ? qualifiedOpportunities.filter((o) => o.isFresherDrive)
    : [];

  const officialPlatforms = new Set<DiscoveryPlatform>([
    "company_career",
    "greenhouse",
    "lever",
    "ashby",
    "amazon_jobs",
  ]);

  const watchlist: WatchlistCompanyItem[] = watchlistRows.map((w) => ({
    id: w.id,
    name: w.name,
    slug: w.slug,
    careerUrl: w.careerUrl,
    atsProvider: w.atsProvider,
    atsBoardToken: w.atsBoardToken,
    programmes: safeParseArray<string>(w.programmesJson),
    isFresherTarget: w.isFresherTarget,
    enabled: w.enabled,
    lastCheckedAt: w.lastCheckedAt ? w.lastCheckedAt.toISOString() : null,
    lastStatus: w.lastStatus,
    lastNote: w.lastNote,
  }));

  const sources: DiscoverySourceStatusItem[] = sourceRows.map((s) => ({
    id: s.id,
    displayName: s.displayName,
    category: s.category as DiscoverySourceStatusItem["category"],
    enabled: s.enabled,
    accessStatus: s.accessStatus as DiscoverySourceStatusItem["accessStatus"],
    statusMessage: s.statusMessage,
    lastAttemptAt: s.lastAttemptAt ? s.lastAttemptAt.toISOString() : null,
    lastSuccessAt: s.lastSuccessAt ? s.lastSuccessAt.toISOString() : null,
    lastRetrievedCount: s.lastRetrievedCount,
    lastError: s.lastError,
    rateLimitResetAt: s.rateLimitResetAt
      ? s.rateLimitResetAt.toISOString()
      : null,
  }));

  const alerts: DiscoveryAlertItem[] = alertRows.map((a) => ({
    id: a.id,
    type: a.type,
    title: a.title,
    message: a.message,
    jobId: a.jobId ?? null,
    isRead: a.isRead,
    createdAt: a.createdAt.toISOString(),
  }));

  const schedule: DiscoveryScheduleConfig = configRow
    ? {
        scheduleEnabled: configRow.scheduleEnabled,
        intervalMinutes: configRow.intervalMinutes,
        lastRunAt: configRow.lastRunAt ? configRow.lastRunAt.toISOString() : null,
      }
    : {
        scheduleEnabled: false,
        intervalMinutes: 60,
        lastRunAt: null,
      };

  return {
    opportunities: qualifiedOpportunities,
    excludedOpportunities,
    savedOpportunities,
    exclusionSummary: {
      totalDiscovered: hydratedAll.length,
      qualifiedCount: qualifiedOpportunities.length,
      excludedCount: excludedOpportunities.length,
      reasonsBreakdown,
    },
    radarVisibility,
    watchlist,
    sources,
    alerts,
    schedule,
    counts: {
      all: qualifiedOpportunities.length,
      fresherRadar: radarEligibleQualified.length,
      official: qualifiedOpportunities.filter((o) =>
        officialPlatforms.has(o.originalPlatform)
      ).length,
      saved: savedOpportunities.length,
      verified: hydratedAll.filter((o) => o.verificationStatus === "VERIFIED")
        .length,
      needsVerification: hydratedAll.filter(
        (o) => o.verificationStatus === "NEEDS_VERIFICATION"
      ).length,
      suspicious: hydratedAll.filter(
        (o) => o.verificationStatus === "SUSPICIOUS"
      ).length,
      totalDiscovered: hydratedAll.length,
      excluded: excludedOpportunities.length,
    },
  };
}
