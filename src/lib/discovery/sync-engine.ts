import { prisma } from "@/lib/db";
import { syncAmazonJobs } from "@/lib/discovery/adapters/amazon-jobs";
import { syncAshbyBoards } from "@/lib/discovery/adapters/ashby";
import { syncOfficialCompanyCareers } from "@/lib/discovery/adapters/company-careers";
import { syncGreenhouseBoards } from "@/lib/discovery/adapters/greenhouse";
import { syncHackerNewsHiring } from "@/lib/discovery/adapters/hackernews";
import { syncLeverBoards } from "@/lib/discovery/adapters/lever";
import {
  syncArbeitnowBoard,
  syncRemotiveBoard,
} from "@/lib/discovery/adapters/public-boards";
import { syncLinkedInSources } from "@/lib/discovery/adapters/social-linkedin";
import { syncRedditHiringPosts } from "@/lib/discovery/adapters/social-reddit";
import { syncXHiringPosts } from "@/lib/discovery/adapters/social-x";
import { upsertCompanyTrustRecord } from "@/lib/discovery/company-trust";
import {
  detectFresherCampaign,
  detectSkillsFromText,
  detectWorkArrangement,
  extractEligibilityMetadata,
  extractSalaryFromText,
  inferJobCategory,
  normalizeCompanyName,
  normalizeJobTitle,
} from "@/lib/discovery/extractors";
import { reverifyDueOpportunities } from "@/lib/discovery/reverify";
import type { RawDiscoveredListing, SourceAdapterResult } from "@/lib/discovery/types";
import { assessJobLegitimacy } from "@/lib/discovery/verification";
import {
  DEFAULT_DISCOVERY_SOURCES,
  DEFAULT_WATCHLIST_COMPANIES,
} from "@/lib/discovery/watchlist-defaults";
import type { DiscoveryPlatform, SourceReference } from "@/types/kokomi";

function safeParseArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function canonicalizeUrl(raw: string): string {
  if (!raw) return "";
  try {
    const u = new URL(raw);
    const trackingParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "gh_src",
      "lever-source",
    ];
    trackingParams.forEach((p) => u.searchParams.delete(p));
    u.hash = "";
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw.trim();
  }
}

export async function ensureDiscoverySetup(): Promise<void> {
  const watchlistCount = await prisma.watchlistCompany.count();
  const hasRubrikSeed =
    watchlistCount > 0
      ? Boolean(await prisma.watchlistCompany.findUnique({ where: { slug: "rubrik" } }))
      : false;
  if (watchlistCount === 0 || (watchlistCount === 17 && !hasRubrikSeed)) {
    for (const entry of DEFAULT_WATCHLIST_COMPANIES) {
      await prisma.watchlistCompany.upsert({
        where: { slug: entry.slug },
        update: {},
        create: {
          name: entry.name,
          slug: entry.slug,
          careerUrl: entry.careerUrl,
          atsProvider: entry.atsProvider,
          atsBoardToken: entry.atsBoardToken,
          programmesJson: JSON.stringify(entry.programmes),
          isFresherTarget: entry.isFresherTarget,
          enabled: true,
        },
      });
    }
  }

  for (const src of DEFAULT_DISCOVERY_SOURCES) {
    await prisma.discoverySourceState.upsert({
      where: { id: src.id },
      update: {},
      create: {
        id: src.id,
        displayName: src.displayName,
        category: src.category,
        enabled: true,
        accessStatus: "ready",
      },
    });
  }

  await prisma.discoveryConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      scheduleEnabled: false,
      intervalMinutes: 60,
    },
  });
}

export interface UpsertSummary {
  created: number;
  mergedDuplicates: number;
  verifiedCount: number;
  needsVerificationCount: number;
  suspiciousCount: number;
  fresherDetectedCount: number;
}

export async function upsertDiscoveredListing(
  raw: RawDiscoveredListing
): Promise<{
  jobId: string;
  action: "created" | "merged";
  isFresherDrive: boolean;
  verificationStatus: string;
}> {
  const now = new Date();
  const cleanAppUrl = canonicalizeUrl(raw.officialApplicationUrl || "");
  const cleanAnnounceUrl = canonicalizeUrl(raw.originalAnnouncementUrl);
  const normCompany = normalizeCompanyName(raw.company);
  const normTitle = normalizeJobTitle(raw.title);
  const canonicalDedupeKey =
    cleanAppUrl ||
    `${normCompany}::${normTitle}` ||
    `${raw.platform}::${raw.externalId}`;

  const skills = detectSkillsFromText(`${raw.title}\n${raw.description}`);
  const fresher = detectFresherCampaign(raw.title, raw.company, raw.description);
  const eligibility = extractEligibilityMetadata(raw.title, raw.description);
  const salary = raw.salary || extractSalaryFromText(raw.description);
  const workArrangement =
    raw.workArrangement || detectWorkArrangement(raw.location, raw.description);
  const category = raw.category || inferJobCategory(raw.title, fresher.isFresherDrive);
  const verification = assessJobLegitimacy(raw);
  const companyTrustId = await upsertCompanyTrustRecord({
    companyName: raw.company,
    officialApplicationUrl: cleanAppUrl || cleanAnnounceUrl,
    companyCareerUrl: raw.companyCareerUrl || "",
    isOfficialAts: raw.isOfficialAts,
    isOfficialCareerSite: raw.isOfficialCareerSite,
    fraudSignals: verification.fraudSignals,
  });

  const incomingRef: SourceReference = {
    platform: raw.platform,
    url: raw.originalAnnouncementUrl,
    externalId: raw.externalId,
    discoveredAt: now.toISOString(),
    authorHandle: raw.authorHandle || undefined,
  };

  // Look up duplicates by canonical key, application URL, announcement URL, or normalized company+title
  const existing = await prisma.discoveredJob.findFirst({
    where: {
      OR: [
        { dedupeKey: canonicalDedupeKey },
        ...(cleanAppUrl ? [{ officialApplicationUrl: cleanAppUrl }] : []),
        { originalAnnouncementUrl: cleanAnnounceUrl },
        ...(normCompany && normTitle
          ? [{ normalizedCompany: normCompany, normalizedTitle: normTitle }]
          : []),
      ],
    },
  });

  if (existing) {
    const existingRefs = safeParseArray<SourceReference>(
      existing.sourceReferencesJson
    );
    const alreadyHasRef = existingRefs.some(
      (r) => r.externalId === raw.externalId || canonicalizeUrl(r.url) === cleanAnnounceUrl
    );
    const mergedRefs = alreadyHasRef
      ? existingRefs
      : [...existingRefs, incomingRef];

    // Upgrade legitimacy ONLY if new source is VERIFIED and existing was NEEDS_VERIFICATION
    const shouldUpgradeStatus =
      verification.status === "VERIFIED" &&
      existing.verificationStatus === "NEEDS_VERIFICATION";

    const nextStatus =
      verification.status === "SUSPICIOUS"
        ? "SUSPICIOUS"
        : shouldUpgradeStatus
          ? "VERIFIED"
          : existing.verificationStatus;

    const nextNotes = shouldUpgradeStatus
      ? `${verification.notes} (Matched across ${mergedRefs.length} sources)`
      : existing.verificationNotes;

    await prisma.discoveredJob.update({
      where: { id: existing.id },
      data: {
        isActive: true,
        lastVerifiedAt: now,
        verificationStatus: nextStatus,
        verificationNotes: nextNotes,
        officialApplicationUrl:
          existing.officialApplicationUrl || cleanAppUrl,
        companyCareerUrl: existing.companyCareerUrl || raw.companyCareerUrl || "",
        companyTrustId,
        educationRequirements: eligibility.educationRequirements,
        eligibleBatchesJson: JSON.stringify(eligibility.eligibleBatches),
        experienceRequirements: eligibility.experienceRequirements,
        minYearsExperience: eligibility.minYearsExperience,
        maxYearsExperience: eligibility.maxYearsExperience,
        sourceReferencesJson: JSON.stringify(mergedRefs),
        title:
          existing.originalPlatform === raw.platform
            ? raw.title.trim()
            : existing.title,
        description:
          existing.originalPlatform === raw.platform ||
          raw.description.length > existing.description.length
            ? raw.description.trim()
            : existing.description,
      },
    });

    if (shouldUpgradeStatus) {
      await prisma.verificationLog.create({
        data: {
          jobId: existing.id,
          status: nextStatus,
          reason: verification.notes,
        },
      });
    }

    return {
      jobId: existing.id,
      action: "merged",
      isFresherDrive: existing.isFresherDrive || fresher.isFresherDrive,
      verificationStatus: nextStatus,
    };
  }

  const created = await prisma.discoveredJob.create({
    data: {
      dedupeKey: canonicalDedupeKey,
      title: raw.title.trim(),
      company: raw.company.trim(),
      normalizedCompany: normCompany,
      normalizedTitle: normTitle,
      description: raw.description.trim(),
      category,
      requiredSkillsJson: JSON.stringify(skills.required),
      preferredSkillsJson: JSON.stringify(skills.preferred),
      location: raw.location.trim() || "Unspecified",
      workArrangement,
      employmentType: raw.employmentType || "",
      experienceRequirements: eligibility.experienceRequirements,
      minYearsExperience: eligibility.minYearsExperience,
      maxYearsExperience: eligibility.maxYearsExperience,
      isFresherDrive: fresher.isFresherDrive,
      fresherCampaignName: fresher.campaignName,
      eligibleBatchesJson: JSON.stringify(eligibility.eligibleBatches),
      educationRequirements: eligibility.educationRequirements,
      minGradeRequirement: eligibility.minGradeRequirement,
      backlogPolicy: eligibility.backlogPolicy,
      gapPolicy: eligibility.gapPolicy,
      agePolicy: eligibility.agePolicy,
      registrationWindow: eligibility.registrationWindow,
      otherConditions: eligibility.otherConditions,
      salary,
      originalAnnouncementUrl: cleanAnnounceUrl || raw.originalAnnouncementUrl,
      originalPlatform: raw.platform,
      authorHandle: raw.authorHandle || "",
      authorName: raw.authorName || "",
      officialApplicationUrl: cleanAppUrl,
      companyCareerUrl: raw.companyCareerUrl || "",
      postedAt: raw.postedAt ?? null,
      discoveredAt: now,
      lastVerifiedAt: now,
      verificationStatus: verification.status,
      verificationNotes: verification.notes,
      fraudSignalsJson: JSON.stringify(verification.fraudSignals),
      expiresAt: raw.expiresAt ?? null,
      isActive: true,
      sourceReferencesJson: JSON.stringify([incomingRef]),
      companyTrustId,
    },
  });

  await prisma.verificationLog.create({
    data: {
      jobId: created.id,
      status: verification.status,
      reason: verification.notes,
    },
  });

  // Create deduped alert for newly detected fresher drives or watchlist official roles
  if (fresher.isFresherDrive || raw.isOfficialAts || raw.isOfficialCareerSite) {
    const alertKey = `new-job-${created.id}`;
    await prisma.discoveryAlert
      .create({
        data: {
          type: fresher.isFresherDrive ? "new_campaign" : "new_job",
          title: fresher.isFresherDrive
            ? `Fresher drive detected: ${created.company}`
            : `New role at ${created.company}`,
          message: `${created.title} (${created.verificationStatus}) discovered via ${raw.platform}.`,
          jobId: created.id,
          dedupeKey: alertKey,
        },
      })
      .catch(() => {});
  }

  return {
    jobId: created.id,
    action: "created",
    isFresherDrive: fresher.isFresherDrive,
    verificationStatus: verification.status,
  };
}

async function markClosedForCompleteBoards(
  boards: Array<{ platform: DiscoveryPlatform; companyName: string }>,
  activeExternalIds: Set<string>
): Promise<number> {
  let closedCount = 0;

  for (const board of boards) {
    const normComp = normalizeCompanyName(board.companyName);
    const openRows = await prisma.discoveredJob.findMany({
      where: {
        originalPlatform: board.platform,
        normalizedCompany: normComp,
        isActive: true,
      },
    });

    for (const row of openRows) {
      const refs = safeParseArray<SourceReference>(row.sourceReferencesJson);
      const stillPresent = refs.some((r) => activeExternalIds.has(r.externalId));
      if (!stillPresent) {
        await prisma.discoveredJob.update({
          where: { id: row.id },
          data: { isActive: false },
        });
        closedCount++;

        await prisma.discoveryAlert
          .create({
            data: {
              type: "opportunity_closed",
              title: `Opportunity closed: ${row.company}`,
              message: `${row.title} is no longer listed on ${board.platform}.`,
              jobId: row.id,
              dedupeKey: `closed-${row.id}`,
            },
          })
          .catch(() => {});
      }
    }
  }

  return closedCount;
}

export interface DiscoverySyncReport {
  ranAt: string;
  sourcesChecked: number;
  retrievedCount: number;
  createdCount: number;
  mergedDuplicatesCount: number;
  closedCount: number;
  sourceResults: Array<{
    sourceId: string;
    displayName: string;
    accessStatus: string;
    statusMessage: string;
    retrieved: number;
  }>;
}

export async function runMultiSourceDiscoverySync(options?: {
  force?: boolean;
  sourceFilter?: string[];
}): Promise<DiscoverySyncReport> {
  await ensureDiscoverySetup();
  const force = options?.force ?? true;
  const now = new Date();

  const [watchlist, sourceStates] = await Promise.all([
    prisma.watchlistCompany.findMany({ where: { enabled: true } }),
    prisma.discoverySourceState.findMany(),
  ]);

  const stateById = new Map(sourceStates.map((s) => [s.id, s]));

  const shouldSkipSource = (sourceId: string): string | null => {
    if (options?.sourceFilter && !options.sourceFilter.includes(sourceId)) {
      return "filtered";
    }
    const state = stateById.get(sourceId);
    if (state && !state.enabled) return "disabled";
    if (state?.rateLimitResetAt && state.rateLimitResetAt > now) {
      return `Rate limited until ${state.rateLimitResetAt.toISOString()}`;
    }
    if (
      !force &&
      state?.lastSuccessAt &&
      now.getTime() - state.lastSuccessAt.getTime() < 10 * 60 * 1000
    ) {
      return "recently_synced";
    }
    return null;
  };

  const ghTargets = watchlist
    .filter((w) => w.atsProvider === "greenhouse" && w.atsBoardToken)
    .map((w) => ({
      id: w.id,
      name: w.name,
      careerUrl: w.careerUrl,
      atsBoardToken: w.atsBoardToken,
    }));

  const leverTargets = watchlist
    .filter((w) => w.atsProvider === "lever" && w.atsBoardToken)
    .map((w) => ({
      id: w.id,
      name: w.name,
      careerUrl: w.careerUrl,
      atsBoardToken: w.atsBoardToken,
    }));

  const ashbyTargets = watchlist
    .filter((w) => w.atsProvider === "ashby" && w.atsBoardToken)
    .map((w) => ({
      id: w.id,
      name: w.name,
      careerUrl: w.careerUrl,
      atsBoardToken: w.atsBoardToken,
    }));

  const amazonWatchlist = watchlist.find((w) => w.atsProvider === "amazon_jobs");
  const careerTargets = watchlist
    .filter((w) => w.atsProvider === "company_career")
    .map((w) => ({
      id: w.id,
      name: w.name,
      careerUrl: w.careerUrl,
      programmes: safeParseArray<string>(w.programmesJson),
    }));

  const tasks: Array<Promise<SourceAdapterResult>> = [];
  const runIfAllowed = (
    sourceId: string,
    fn: () => Promise<SourceAdapterResult>
  ) => {
    const skip = shouldSkipSource(sourceId);
    if (!skip) {
      tasks.push(fn());
    }
  };

  if (ghTargets.length > 0) {
    runIfAllowed("greenhouse", () => syncGreenhouseBoards(ghTargets));
  }
  if (leverTargets.length > 0) {
    runIfAllowed("lever", () => syncLeverBoards(leverTargets));
  }
  if (ashbyTargets.length > 0) {
    runIfAllowed("ashby", () => syncAshbyBoards(ashbyTargets));
  }
  if (amazonWatchlist) {
    runIfAllowed("amazon_jobs", () => syncAmazonJobs(amazonWatchlist.id));
  }
  if (careerTargets.length > 0) {
    runIfAllowed("company_career", () =>
      syncOfficialCompanyCareers(careerTargets)
    );
  }
  runIfAllowed("hackernews", () => syncHackerNewsHiring());
  runIfAllowed("remotive", () => syncRemotiveBoard());
  runIfAllowed("arbeitnow", () => syncArbeitnowBoard());
  runIfAllowed("x", () => syncXHiringPosts());
  runIfAllowed("reddit", () => syncRedditHiringPosts());
  runIfAllowed("linkedin", () => syncLinkedInSources());

  const settled = await Promise.allSettled(tasks);

  let retrievedCount = 0;
  let createdCount = 0;
  let mergedDuplicatesCount = 0;
  let closedCount = 0;
  const sourceResults: DiscoverySyncReport["sourceResults"] = [];

  for (const outcome of settled) {
    if (outcome.status !== "fulfilled") continue;
    const res = outcome.value;
    retrievedCount += res.listings.length;

    const activeExternalIds = new Set<string>();
    for (const raw of res.listings) {
      activeExternalIds.add(raw.externalId);
      const upserted = await upsertDiscoveredListing(raw);
      if (upserted.action === "created") createdCount++;
      else mergedDuplicatesCount++;
    }

    if (res.completeBoardTokens && res.completeBoardTokens.length > 0) {
      closedCount += await markClosedForCompleteBoards(
        res.completeBoardTokens,
        activeExternalIds
      );
    }

    if (res.watchlistUpdates) {
      for (const wu of res.watchlistUpdates) {
        await prisma.watchlistCompany
          .update({
            where: { id: wu.companyId },
            data: {
              lastCheckedAt: now,
              lastStatus: wu.lastStatus,
              lastNote: wu.lastNote,
            },
          })
          .catch(() => {});
      }
    }

    const isSuccess =
      res.accessStatus === "ok" || res.accessStatus === "connected";

    await prisma.discoverySourceState.upsert({
      where: { id: res.sourceId },
      update: {
        accessStatus: res.accessStatus,
        statusMessage: res.statusMessage,
        lastAttemptAt: now,
        ...(isSuccess ? { lastSuccessAt: now } : {}),
        lastRetrievedCount: res.listings.length,
        lastError: res.error || "",
        rateLimitResetAt: res.rateLimitResetAt ?? null,
      },
      create: {
        id: res.sourceId,
        displayName: res.displayName,
        category: res.category,
        accessStatus: res.accessStatus,
        statusMessage: res.statusMessage,
        lastAttemptAt: now,
        ...(isSuccess ? { lastSuccessAt: now } : {}),
        lastRetrievedCount: res.listings.length,
        lastError: res.error || "",
        rateLimitResetAt: res.rateLimitResetAt ?? null,
      },
    });

    sourceResults.push({
      sourceId: res.sourceId,
      displayName: res.displayName,
      accessStatus: res.accessStatus,
      statusMessage: res.statusMessage,
      retrieved: res.listings.length,
    });
  }

  await prisma.discoveryConfig.upsert({
    where: { id: "default" },
    update: { lastRunAt: now },
    create: { id: "default", lastRunAt: now },
  });

  // Live re-verification of due active verified opportunities (rate-limited batch)
  await reverifyDueOpportunities(8).catch(() => {});

  return {
    ranAt: now.toISOString(),
    sourcesChecked: settled.length,
    retrievedCount,
    createdCount,
    mergedDuplicatesCount,
    closedCount,
    sourceResults,
  };
}
