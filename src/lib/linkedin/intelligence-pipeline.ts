import { prisma } from "@/lib/db";
import { upsertDiscoveredListing } from "@/lib/discovery/sync-engine";
import { assessLinkedInCompatibility } from "@/lib/linkedin/compatibility";
import { assessCompanyAndVacancyIntelligence } from "@/lib/linkedin/company-intelligence";
import { discoverAndValidateRecruiterEmails } from "@/lib/linkedin/email-discovery";
import { extractLinkedInJobDetails } from "@/lib/linkedin/job-extractor";
import { resolvePublicVacancy } from "@/lib/linkedin/vacancy-resolver";
import { discoverRelevantLinkedInRecruiters } from "@/lib/linkedin/recruiter-discovery";
import { validateAndResolveLinkedInJobUrl } from "@/lib/linkedin/url-validator";
import { getFullCandidateProfile } from "@/lib/profile-service";
import type { LinkedInIntelligenceReport } from "@/types/kokomi";

export interface LinkedInPipelineInput {
  url: string;
  manualDescription?: string;
  screenshotBase64?: string;
  screenshotMimeType?: string;
  titleHint?: string;
  companyHint?: string;
  locationHint?: string;
  posterNameHint?: string;
  posterRoleHint?: string;
  posterLinkedinUrlHint?: string;
  officialApplicationUrlHint?: string;
}

export type LinkedInPipelineOutcome =
  | {
      status: "invalid_url";
      error: string;
      reason: string;
    }
  | {
      status: "needs_manual_input";
      submittedUrl: string;
      canonicalUrl: string;
      linkedinJobId: string;
      accessNote: string;
      partialTitle?: string;
      partialCompany?: string;
    }
  | {
      status: "completed";
      report: LinkedInIntelligenceReport;
    };

/**
 * Full LinkedIn Job Intelligence & Recruiter Discovery Orchestrator:
 * 1) Strict LinkedIn job URL validation (safe lnkd.in redirect + SSRF guard)
 * 2) Permitted public job extraction OR manual/screenshot continuation
 * 3) Company identity + public review check + official ATS/career verification
 * 4) 3-stage relevant recruiter discovery
 * 5) Email discovery + domain & DNS MX validation with strict confidence labels
 * 6) Confirmed Resume & Candidate Profile compatibility (no synthetic match %)
 * 7) Persistent storage in DiscoveredJob + LinkedInIntelligenceDossier
 */
export async function runLinkedInIntelligencePipeline(
  input: LinkedInPipelineInput
): Promise<LinkedInPipelineOutcome> {
  // 1. Validate LinkedIn job URL strictly
  const validated = await validateAndResolveLinkedInJobUrl(input.url);
  if (!validated.valid) {
    return {
      status: "invalid_url",
      error: validated.error,
      reason: validated.reason,
    };
  }

  // 2. Extract job details (never bypasses LinkedIn auth/CAPTCHA)
  let extracted = await extractLinkedInJobDetails({
    originalUrl: validated.originalUrl,
    canonicalUrl: validated.canonicalUrl,
    linkedinJobId: validated.linkedinJobId,
    manualDescription: input.manualDescription,
    screenshotBase64: input.screenshotBase64,
    screenshotMimeType: input.screenshotMimeType,
    titleHint: input.titleHint,
    companyHint: input.companyHint,
    locationHint: input.locationHint,
    posterNameHint: input.posterNameHint,
    posterRoleHint: input.posterRoleHint,
    posterLinkedinUrlHint: input.posterLinkedinUrlHint,
    officialApplicationUrlHint: input.officialApplicationUrlHint,
  });

  let vacancySourceUrl: string | undefined;
  if (extracted.needsManualDescription) {
    const resolved = await resolvePublicVacancy(validated.linkedinJobId);
    if (resolved) {
      vacancySourceUrl = resolved.sourceUrl;
      const parsed = await extractLinkedInJobDetails({
        originalUrl: validated.originalUrl, canonicalUrl: validated.canonicalUrl,
        linkedinJobId: validated.linkedinJobId, manualDescription: resolved.description,
        titleHint: resolved.title, companyHint: resolved.company, locationHint: resolved.location,
        officialApplicationUrlHint: resolved.sourceUrl,
      });
      extracted = { ...parsed, extractionStatus: 'retrieved_public',
        employmentType: resolved.employmentType || parsed.employmentType,
        jobPoster: extracted.jobPoster,
        accessNote: 'Recovered the vacancy from a corroborated public employer or ATS listing.' };
    }
  }
  if (extracted.needsManualDescription) {
    return {
      status: "needs_manual_input",
      submittedUrl: validated.originalUrl,
      canonicalUrl: validated.canonicalUrl,
      linkedinJobId: validated.linkedinJobId,
      accessNote: extracted.accessNote,
      partialTitle: extracted.title || undefined,
      partialCompany:
        extracted.company && extracted.company !== "Unverified Employer"
          ? extracted.company
          : undefined,
    };
  }

  // 3. Parallel independent Company Intelligence & Profile retrieval
  const [companyIntelligence, profile] = await Promise.all([
    assessCompanyAndVacancyIntelligence(extracted),
    getFullCandidateProfile(),
  ]);

  // 4. 3-stage Recruiter Discovery Engine
  const recruiterResult = await discoverRelevantLinkedInRecruiters(
    extracted,
    companyIntelligence
  );

  // Update recruiter association check after Stage 4
  if (recruiterResult.recruiters.length > 0) {
    companyIntelligence.recruiterAssociationVerified = true;
  }

  // 5. Email Discovery & DNS MX validation
  const emailResult = await discoverAndValidateRecruiterEmails({
    extracted,
    companyIntel: companyIntelligence,
    recruiters: recruiterResult.recruiters,
  });

  // 6. Candidate Profile Compatibility (strictly grounded, zero fabricated %)
  const compatibility = assessLinkedInCompatibility(
    extracted,
    companyIntelligence,
    profile
  );

  const effectiveAppUrl =
    companyIntelligence.officialCareerMatchUrl ||
    extracted.officialApplicationUrl ||
    "";

  // 7. Persist unified DiscoveredJob + LinkedInIntelligenceDossier in SQLite
  const upserted = await upsertDiscoveredListing({
    externalId: `li-${validated.linkedinJobId}`,
    platform: "linkedin",
    title: extracted.title,
    company: companyIntelligence.officialName,
    description: extracted.description,
    location: extracted.location,
    workArrangement: extracted.workArrangement,
    employmentType: extracted.employmentType,
    salary: extracted.salary,
    originalAnnouncementUrl: validated.canonicalUrl,
    officialApplicationUrl: effectiveAppUrl,
    companyCareerUrl: companyIntelligence.officialWebsite,
    authorName: recruiterResult.recruiters[0]?.name || "",
    authorHandle: recruiterResult.recruiters[0]?.linkedinProfileUrl || "",
    postedAt: new Date(),
    isOfficialAts: Boolean(companyIntelligence.appearsOnOfficialCareers),
    isOfficialCareerSite: Boolean(companyIntelligence.officialCareerMatchUrl),
  });

  if (extracted.isExpiredOrDeleted) {
    await prisma.discoveredJob.update({
      where: { id: upserted.jobId },
      data: { isActive: false },
    }).catch(() => {});
  }

  const limitations = Array.from(
    new Set([
      ...extracted.limitations,
      ...companyIntelligence.reviewSources
        .filter((r) => r.accessStatus !== "retrieved")
        .map(
          (r) => `${r.sourceName}: ${r.sentimentSummary}`
        ),
      ...recruiterResult.checkedSources
        .filter((s) => s.status !== "checked")
        .map((s) => `${s.label}: ${s.note}`),
    ])
  );

  const report: LinkedInIntelligenceReport = {
    vacancySourceUrl,
    jobId: upserted.jobId,
    originalLinkedinUrl: validated.originalUrl,
    canonicalLinkedinUrl: validated.canonicalUrl,
    linkedinJobId: validated.linkedinJobId,
    researchedAt: new Date().toISOString(),
    extractionStatus: extracted.extractionStatus,
    accessNote: extracted.accessNote,
    overview: {
      title: extracted.title,
      company: companyIntelligence.officialName,
      companyLinkedinUrl:
        extracted.companyLinkedinUrl || companyIntelligence.linkedinCompanyUrl,
      companyOfficialWebsite: companyIntelligence.officialWebsite,
      location: extracted.location,
      workArrangement: extracted.workArrangement,
      employmentType: extracted.employmentType,
      experienceRequirements: extracted.experienceRequirements,
      educationRequirements: extracted.educationRequirements,
      graduationBatchEligibility: extracted.graduationBatchEligibility,
      salary: extracted.salary,
      postedDate: extracted.postedDate,
      applicationDeadline: extracted.applicationDeadline,
      officialApplicationUrl: effectiveAppUrl,
      originalLinkedinUrl: validated.canonicalUrl,
      responsibilities: extracted.responsibilities,
      requiredSkills: extracted.requiredSkills,
      preferredSkills: extracted.preferredSkills,
      description: extracted.description,
    },
    companyIntelligence,
    recruiters: recruiterResult.recruiters,
    recruiterDiscoveryNote: recruiterResult.recruiterDiscoveryNote,
    recruiterCheckedSources: recruiterResult.checkedSources,
    emails: emailResult.emails,
    emailDiscoveryNote: emailResult.emailDiscoveryNote,
    compatibility,
    limitations,
  };

  await prisma.linkedInIntelligenceDossier.upsert({
    where: { discoveredJobId: upserted.jobId },
    create: {
      discoveredJobId: upserted.jobId,
      canonicalLinkedinUrl: validated.canonicalUrl,
      linkedinJobId: validated.linkedinJobId,
      reportJson: JSON.stringify(report),
      lastResearchedAt: new Date(),
    },
    update: {
      canonicalLinkedinUrl: validated.canonicalUrl,
      linkedinJobId: validated.linkedinJobId,
      reportJson: JSON.stringify(report),
      lastResearchedAt: new Date(),
    },
  });

  return {
    status: "completed",
    report,
  };
}

export async function getSavedLinkedInDossierByJobId(
  discoveredJobId: string
): Promise<LinkedInIntelligenceReport | null> {
  const row = await prisma.linkedInIntelligenceDossier.findUnique({
    where: { discoveredJobId },
  });
  if (!row) return null;
  try {
    return JSON.parse(row.reportJson) as LinkedInIntelligenceReport;
  } catch {
    return null;
  }
}
