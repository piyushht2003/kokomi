import { buildApplicationPrepPack } from "@/lib/application-assistant";
import { computeOnboardingGaps } from "@/lib/chat/service";
import { CHAT_ACTIONS, classifyChatIntent, focusedJobReference, resolveConversationJobId } from "@/lib/chat/intent";
import { respondGenerally, type ConversationMessage } from "./general";
import { generateConversation } from "@/lib/ai/conversation-service";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";
import { getDiscoveryWorkspaceData, hydrateOpportunity } from "@/lib/discovery/query-service";
import { runMultiSourceDiscoverySync } from "@/lib/discovery/sync-engine";
import { lookupPublicRecruiterContacts } from "@/lib/discovery/recruiter-lookup";
import { generateLinkedInRecruiterEmail } from "@/lib/linkedin/email-generator";
import {
  getSavedLinkedInDossierByJobId,
  runLinkedInIntelligencePipeline,
} from "@/lib/linkedin/intelligence-pipeline";
import { getFullCandidateProfile } from "@/lib/profile-service";
import { formatCompactUrl } from "@/lib/url-display";
import type {
  CandidateProfile,
  ChatAttachment,
  LinkedInIntelligenceReport,
  ChatConversationContext,
  DiscoveredOpportunity,
  OnboardingPreferenceGap,
  TrackedApplicationStatus,
} from "@/types/kokomi";

export interface ChatTurnRequest {
  /** From the authenticated conversation only. Never bind this to client JSON. */
  reports?: Map<string, LinkedInIntelligenceReport>;
  message: string;
  action?:
    | "message"
    | "paste_url"
    | "resume_attached"
    | "confirm_onboarding"
    | "find_recruiter"
    | "draft_email"
    | "interview_prep"
    | "track_application";
  url?: string;
  manualDescription?: string;
  screenshotBase64?: string;
  screenshotMimeType?: string;
  screenshotName?: string;
  jobTitle?: string;
  company?: string;
  locationHint?: string;
  posterName?: string;
  posterRole?: string;
  posterLinkedinUrl?: string;
  officialApplyUrl?: string;
  tone?: "concise" | "professional" | "short" | "warm";
  fileName?: string;
  jobId?: string;
  warnings?: string[];
}

export interface ChatTurnResult {
  replyText: string;
  attachments: ChatAttachment[];
  nextContext: ChatConversationContext;
  suggestedTitle?: string;
}

const CITY_TERMS = [
  "bengaluru",
  "bangalore",
  "pune",
  "hyderabad",
  "mumbai",
  "chennai",
  "delhi",
  "new delhi",
  "ncr",
  "noida",
  "gurugram",
  "gurgaon",
  "kolkata",
  "ahmedabad",
  "kochi",
];

function formatGapQuestions(
  gaps: OnboardingPreferenceGap[],
  unconfirmedCount: number
): string[] {
  const qs: string[] = [];
  if (unconfirmedCount > 0) {
    qs.push(
      `Confirm your ${unconfirmedCount} newly extracted resume item(s) below (and rate your skill proficiencies honestly).`
    );
  }
  if (gaps.includes("preferredLocations")) {
    qs.push(
      "Your **preferred Indian cities** (e.g., Bengaluru, Pune, Hyderabad, Noida)."
    );
  }
  if (gaps.includes("employmentTypes")) {
    qs.push("Your **job type** (for example, full-time, internship, or contract).");
  }
  return qs;
}

async function resolveReferencedJobs(
  text: string,
  explicitJobId: string | undefined,
  context: ChatConversationContext,
  qualified: DiscoveredOpportunity[],
  profile: CandidateProfile
): Promise<DiscoveredOpportunity[]> {
  const allById = new Map<string, DiscoveredOpportunity>(
    qualified.map((j) => [j.id, j])
  );

  // Also allow resolving jobs inspected earlier via Paste URL even if outside strict feed
  const missingIds = [
    ...(explicitJobId ? [explicitJobId] : []),
    ...context.lastShownJobIds,
    ...(context.focusedJobId ? [context.focusedJobId] : []),
  ].filter((id) => !allById.has(id));

  if (missingIds.length > 0) {
    const extraRows = await prisma.discoveredJob.findMany({
      where: { id: { in: Array.from(new Set(missingIds)) } },
      include: { companyTrust: true },
    });
    for (const r of extraRows) {
      allById.set(r.id, hydrateOpportunity(r, profile));
    }
  }

  if (explicitJobId && allById.has(explicitJobId)) {
    return [allById.get(explicitJobId)!];
  }
  if (explicitJobId) return [];

  const lower = text.toLowerCase();
  const shown = context.lastShownJobIds
    .map((id) => allById.get(id))
    .filter((j): j is DiscoveredOpportunity => Boolean(j));
  const pool = shown.length > 0 ? shown : qualified;

  // Multi-job comparison resolution
  if (/\bcompare\b/i.test(lower)) {
    const picked: DiscoveredOpportunity[] = [];
    if (/(first|1st|#1|\b1\b)/i.test(lower) && pool[0]) picked.push(pool[0]);
    if (/(second|2nd|#2|\b2\b)/i.test(lower) && pool[1]) picked.push(pool[1]);
    if (/(third|3rd|#3|\b3\b)/i.test(lower) && pool[2]) picked.push(pool[2]);
    if (picked.length < 2) {
      for (const j of pool) {
        if (
          lower.includes(j.company.toLowerCase()) &&
          !picked.some((p) => p.id === j.id)
        ) {
          picked.push(j);
        }
      }
    }
    if (picked.length >= 2) return picked.slice(0, 2);
    if (pool.length >= 2) return pool.slice(0, 2);
  }

  if (/\b(second|2nd|#2|job 2)\b/i.test(lower) && pool[1]) return [pool[1]];
  if (/\b(third|3rd|#3|job 3)\b/i.test(lower) && pool[2]) return [pool[2]];
  if (/\b(first|1st|#1|job 1)\b/i.test(lower) && pool[0]) return [pool[0]];

  for (const j of pool) {
    if (lower.includes(j.company.toLowerCase())) {
      return [j];
    }
  }

  if (context.focusedJobId && allById.has(context.focusedJobId)) {
    return [allById.get(context.focusedJobId)!];
  }

  const focused = focusedJobReference(context);
  return focused && allById.has(focused) ? [allById.get(focused)!] : [];
}

/**
 * Optionally polishes an already fact-grounded assistant response using the
 * user's configured LLM key (never adding unverified facts). Falls back smoothly
 * when no API key is set.
 */
async function maybePolishReplyWithLlm(
  deterministicSummary: string,
  userPrompt: string,
  factSnapshot: Record<string, unknown>
): Promise<string> {
  try {
    const result = await generateConversation({
      instructions: "Rewrite the supplied draft concisely in Markdown. Use only supplied facts. Preserve uncertainty and do not invent details.",
      messages: [{ role: "user", content: JSON.stringify({ userPrompt, factSnapshot, draft: deterministicSummary }) }],
    });
    return result.text || deterministicSummary;
  } catch {
    return deterministicSummary;
  }
}

async function tryApplyConversationalPreferences(
  text: string,
  profile: CandidateProfile
): Promise<boolean> {
  const lower = text.toLowerCase();
  let updatedSomething = false;

  // Experience years / fresher detection
  const expMatch = lower.match(/\b(\d{1,2})\s*(?:\+?\s*)?(?:years?|yrs?)\b/);
  const mentionsFresher = /\b(fresher|0\s*years?|fresh grad(?:uate)?|new grad)\b/i.test(
    lower
  );
  if (expMatch || mentionsFresher) {
    const yrs = mentionsFresher ? 0 : Number(expMatch![1]);
    await prisma.candidateProfile.update({
      where: { id: profile.id },
      data: {
        yearsExperience: yrs,
        identifiesAsFresher: yrs === 0 ? true : false,
        experienceConfirmed: true,
      },
    });
    updatedSomething = true;
  }

  // Preferred cities detection
  const matchedCities = CITY_TERMS.filter((c) => lower.includes(c)).map(
    (c) => c.charAt(0).toUpperCase() + c.slice(1)
  );
  const modes: Array<"Remote" | "Hybrid" | "On-site"> = [];
  if (/\bremote\b/i.test(lower)) modes.push("Remote");
  if (/\bhybrid\b/i.test(lower)) modes.push("Hybrid");
  if (/\bon[- ]?site\b|\bin[- ]?office\b/i.test(lower)) modes.push("On-site");

  const titleCandidates = [
    "Frontend Developer",
    "Software Engineer",
    "Full Stack Developer",
    "Backend Developer",
    "React Developer",
    "Software Development Engineer",
  ].filter((t) => lower.includes(t.toLowerCase().split(" ")[0]));

  if (matchedCities.length > 0 || modes.length > 0 || titleCandidates.length > 0) {
    const existingPrefs = profile.jobPreferences;
    const nextTitles =
      titleCandidates.length > 0
        ? Array.from(new Set([...existingPrefs.preferredTitles, ...titleCandidates]))
        : existingPrefs.preferredTitles;
    const nextCities =
      matchedCities.length > 0
        ? Array.from(new Set([...existingPrefs.preferredLocations, ...matchedCities]))
        : existingPrefs.preferredLocations;
    const nextModes =
      modes.length > 0
        ? Array.from(new Set([...existingPrefs.workModes, ...modes]))
        : existingPrefs.workModes;
    const nextLevel =
      existingPrefs.experienceLevel ||
      (mentionsFresher || (expMatch && Number(expMatch[1]) <= 1) ? "Entry" : "");

    await prisma.jobPreferences.upsert({
      where: { profileId: profile.id },
      create: {
        profileId: profile.id,
        preferredTitlesJson: JSON.stringify(nextTitles),
        preferredLocationsJson: JSON.stringify(nextCities),
        workModesJson: JSON.stringify(nextModes),
        experienceLevel: nextLevel,
        confirmed: true,
      },
      update: {
        preferredTitlesJson: JSON.stringify(nextTitles),
        preferredLocationsJson: JSON.stringify(nextCities),
        workModesJson: JSON.stringify(nextModes),
        ...(nextLevel ? { experienceLevel: nextLevel } : {}),
        confirmed: true,
      },
    });
    updatedSomething = true;
  }

  return updatedSomething;
}

async function respondToGeneralMessage(
  text: string,
  history: ConversationMessage[],
  reports: ChatTurnRequest["reports"],
  context: ChatConversationContext,
  onText?: (delta: string) => void
): Promise<string> {
  const reference: Record<string, unknown> = {};
  if (/\b(my|me|profile|resume|background|skills|experience)\b/i.test(text)) {
    const profile = await getFullCandidateProfile();
    reference.candidate = {
      ...(profile.personalConfirmed ? { headline: profile.headline, summary: profile.summary, location: profile.currentLocation } : {}),
      ...(profile.experienceConfirmed ? { yearsExperience: profile.yearsExperience, identifiesAsFresher: profile.identifiesAsFresher } : {}),
      skills: profile.skills.filter((s) => s.confirmed).map((s) => s.name),
      experience: profile.experience.filter((e) => e.confirmed),
      education: profile.education.filter((e) => e.confirmed),
      projects: profile.projects.filter((p) => p.confirmed),
    };
  }
  if (context.focusedLinkedinJobId && /\b(this job|that job|this role|that role|tell me more|it)\b/i.test(text)) {
    const report = reports ? reports.get(context.focusedLinkedinJobId) : await getSavedLinkedInDossierByJobId(context.focusedLinkedinJobId).catch(() => null);
    if (report) reference.job = { overview: report.overview, compatibility: report.compatibility };
  }
  return respondGenerally(text, history, { context: reference, onText });
}

/**
 * Main conversational orchestrator delegating strictly to KOKOMI's verified backend
 * services (Resume, Qualification, Re-verification, CompanyTrust, RecruiterLookup,
 * ApplicationPrep, and SQLite Tracker).
 */
export async function handleChatTurn(
  req: ChatTurnRequest,
  context: ChatConversationContext,
  isFirstMessage: boolean,
  history: ConversationMessage[] = [],
  onText?: (delta: string) => void
): Promise<ChatTurnResult> {
  if (req.action && !CHAT_ACTIONS.some((action) => action === req.action)) {
    return { replyText: 'That workflow action is unavailable. Please choose another action.', attachments: [], nextContext: context };
  }
  try {
    return await orchestrateChatTurn(req, context, isFirstMessage, history, onText);
  } catch (error) {
    console.error("KOKOMI chat workflow failed", error);
    return {
      replyText: "I couldn’t complete that request. Your conversation is preserved. Please try again.",
      attachments: [],
      nextContext: context,
    };
  }
}

// Parse only explicit metadata lines. Never infer a company from a URL slug.
function jobDescriptionFields(description: string) {
  const lines = description.split(/\r?\n/).slice(0, 30).map(line =>
    line.replace(/\*\*/g, "").replace(/^\s*[-•#]+\s*/, "").trim()
  );
  function field(label: RegExp) {
    for (const line of lines) {
      const value = label.exec(line)?.[1]?.trim();
      if (value && value.length <= 120 && !/https?:\/\//i.test(value)) return value;
    }
  }
  return {
    title: field(/^(?:job title|role|position|title)\s*[:：–—-]\s*(.+)$/i),
    company: field(/^(?:company(?: name)?|employer|organi[sz]ation)\s*[:：–—-]\s*(.+)$/i),
    location: field(/^(?:job location|location|city)\s*[:：–—-]\s*(.+)$/i),
  };
}

async function orchestrateChatTurn(
  req: ChatTurnRequest,
  context: ChatConversationContext,
  isFirstMessage: boolean,
  history: ConversationMessage[],
  onText?: (delta: string) => void
): Promise<ChatTurnResult> {
  const text = req.message.trim();
  const lower = text.toLowerCase();
  const intent = classifyChatIntent(text, req.action, context);
  // Resolve inspection before the fast path for ordinary chat. Never treat an
  // employer's application link inside a pasted JD as a new LinkedIn job.
  const pending = context.pendingManualUrl;
  const plainTurn = !req.action || req.action === "message";
  const hasAttachment = Boolean(req.manualDescription?.trim() || (req.screenshotBase64 && req.screenshotMimeType));
  const isPastedDescription = Boolean(pending && plainTurn && !req.url && !hasAttachment &&
    text.length >= 100 && /\b(job title|company name|responsibilities|qualifications|requirements|job description|about the job|years? of experience|what you.ll do|required skills)\b/i.test(text));
  const inlineLink = plainTurn && !hasAttachment && !isPastedDescription
    ? text.match(/(?:^|[\s(<])((?:https?:\/\/)?(?:(?:[a-z]{2,3}\.)?linkedin\.com\/(?:comm\/)?jobs\/|(?:www\.)?lnkd\.in\/)[^\s<>)]*)/i)?.[1]?.replace(/[.,;!\]]+$/, "")
    : undefined;
  const extractedUrl = req.url?.trim() || (inlineLink && !/^https?:/i.test(inlineLink) ? "https://" + inlineLink : inlineLink);
  const inspectLink = Boolean(extractedUrl || req.action === "paste_url" || hasAttachment || isPastedDescription);
  const resumePending = pending && (!extractedUrl || extractedUrl === pending.url || extractedUrl === pending.canonicalUrl);
  // Ordinary conversation should not wait for profile or job database queries.
  if (
    !inspectLink && intent === "general" &&
    !context.onboardingPending &&
    req.action !== "confirm_onboarding" &&
    req.action !== "resume_attached"
  ) {
    return {
      replyText: await respondToGeneralMessage(text, history, req.reports, context, onText),
      attachments: [],
      nextContext: context,
      suggestedTitle: isFirstMessage ? text.slice(0, 48) : undefined,
    };
  }
  let profile = await getFullCandidateProfile();
  let appliedOnboarding = false;
  if (!inspectLink && context.onboardingPending && !req.action && intent === "general") {
    const applied = await tryApplyConversationalPreferences(text, profile);
    if (applied) {
      appliedOnboarding = true;
      profile = await getFullCandidateProfile();
    }
  }
  const gaps = computeOnboardingGaps(profile);

  // Helper to run strict qualified discovery with optional natural-language refinements
  const runQualifiedSearch = async (filterText: string, existingWorkspace?: Awaited<ReturnType<typeof getDiscoveryWorkspaceData>>) => {
    let workspace = existingWorkspace ?? await getDiscoveryWorkspaceData();
    let syncReport: Awaited<ReturnType<typeof runMultiSourceDiscoverySync>> | null = null;
    if (workspace.exclusionSummary.totalDiscovered === 0) {
      try {
        syncReport = await runMultiSourceDiscoverySync({ force: false });
        workspace = await getDiscoveryWorkspaceData();
      } catch {
        // Return the honest empty-source state below; never claim a successful sync.
      }
    }
    const qLower = filterText.toLowerCase();
    let results = [...workspace.opportunities];
    const appliedFilters: string[] = [];

    const mentionedCity = CITY_TERMS.find((c) => qLower.includes(c));
    if (mentionedCity) {
      const cityAliases =
        mentionedCity === "bengaluru" || mentionedCity === "bangalore"
          ? ["bengaluru", "bangalore"]
          : mentionedCity === "gurugram" || mentionedCity === "gurgaon"
            ? ["gurugram", "gurgaon", "delhi", "ncr", "noida"]
            : [mentionedCity];
      results = results.filter((j) =>
        cityAliases.some((a) => j.location.toLowerCase().includes(a))
      );
      appliedFilters.push(`Location: ${mentionedCity}`);
    }

    if (/\bexclude\s+intern|\bno\s+intern|without\s+intern|full[- ]?time\s+only\b/i.test(qLower)) {
      results = results.filter(
        (j) =>
          !/\bintern/i.test(j.title) &&
          !/\binternship\b/i.test(j.employmentType)
      );
      appliedFilters.push("Excluded internships");
    }

    if (/\bremote\b/i.test(qLower) && !/\bnon[- ]remote\b/i.test(qLower)) {
      results = results.filter(
        (j) =>
          j.workArrangement === "Remote" ||
          j.indiaCompatibility === "remote_india_explicit"
      );
      appliedFilters.push("India-eligible remote only");
    }

    if (/\bfresher\b|\bgraduate\b|\bcampus\b|\bdrive\b/i.test(qLower)) {
      if (workspace.radarVisibility.visible) {
        results = results.filter((j) => j.isFresherDrive);
        appliedFilters.push("Fresher / graduate hiring");
      } else {
        appliedFilters.push(
          workspace.radarVisibility.status === "hidden_experienced"
            ? "Fresher radar hidden for experienced profile; showing entry/qualified matches"
            : "Experience confirmation needed for fresher radar"
        );
      }
    }

    const topicKeywords = [
      "frontend",
      "front-end",
      "react",
      "full stack",
      "fullstack",
      "backend",
      "python",
      "java",
      "node",
      "typescript",
    ].filter((kw) => qLower.includes(kw));
    if (topicKeywords.length > 0) {
      results = results.filter((j) => {
        const hay = `${j.title} ${j.description} ${j.requiredSkills.join(" ")}`.toLowerCase();
        return topicKeywords.some((kw) => hay.includes(kw));
      });
      appliedFilters.push(`Focus: ${topicKeywords.join(", ")}`);
    }

    const preferredEmploymentTypes = profile.jobPreferences.employmentTypes;
    if (preferredEmploymentTypes.length > 0) {
      results = results.filter((job) =>
        preferredEmploymentTypes.some((type) =>
          job.employmentType.toLowerCase().includes(type.toLowerCase())
        )
      );
      appliedFilters.push(`Job type: ${preferredEmploymentTypes.join(", ")}`);
    }

    return { workspace, results, appliedFilters, syncReport };
  };

  // --------------------------------------------------------------------------
  // 1. ATTACH RESUME WORKFLOW
  // --------------------------------------------------------------------------
  if (req.action === "resume_attached") {
    const questions = formatGapQuestions(
      gaps.missingPreferences,
      gaps.unconfirmedCount
    );
    const hasAll = questions.length === 0;

    if (hasAll) {
      const { workspace, results, syncReport } = await runQualifiedSearch("");
      const top = results.slice(0, 6);
      const reply = top.length
        ? `I parsed **${req.fileName || "your resume"}** and confirmed your profile is already complete (no repeated questions needed). Here are **${top.length}** verified qualifying opportunities matching your profile in India:`
        : workspace.exclusionSummary.totalDiscovered === 0
          ? `I parsed **${req.fileName || "your resume"}** and used the confirmed profile to check available job sources. No listings are in the discovery store yet${syncReport ? ` (${syncReport.retrievedCount} returned by the latest sync)` : ""}. Try Refresh in Job Intelligence, then I can match the available roles against your profile.`
          : `I parsed **${req.fileName || "your resume"}**. Your profile is already confirmed! **0 of ${workspace.exclusionSummary.totalDiscovered}** discovered roles passed the current location, verification, and eligibility checks. You can paste a specific job link below or adjust your location and job-type preferences.`;

      return {
        replyText: reply,
        attachments: [
          {
            type: "resume_onboarding",
            fileName: req.fileName || profile.activeResume?.originalName || "Resume.pdf",
            summaryNote: "All required profile details and preferences are already confirmed.",
            unconfirmedCount: 0,
            missingPreferences: [],
            warnings: req.warnings ?? [],
          },
          ...(top.length > 0
            ? [{ type: "jobs" as const, title: "Qualified Opportunities", jobs: top }]
            : []),
        ],
        nextContext: {
          ...context,
          onboardingPending: false,
          lastShownJobIds: top.map((j) => j.id),
          focusedJobId: top[0]?.id ?? context.focusedJobId,
        },
        suggestedTitle: isFirstMessage
          ? `Resume setup (${req.fileName || "PDF"})`
          : undefined,
      };
    }

    const reply = `I parsed **${req.fileName || "your resume"}** and saved the extracted details to your Resume & Profile.\n\nBefore I filter for high-confidence roles, please confirm only the remaining missing/unconfirmed items:\n${questions
      .map((q) => `- ${q}`)
      .join("\n")}`;

    return {
      replyText: reply,
      attachments: [
        {
          type: "resume_onboarding",
          fileName: req.fileName || profile.activeResume?.originalName || "Resume.pdf",
          summaryNote:
            "Review extracted fields below or answer missing preferences naturally in chat.",
          unconfirmedCount: gaps.unconfirmedCount,
          missingPreferences: gaps.missingPreferences,
          warnings: req.warnings ?? [],
        },
      ],
      nextContext: {
        ...context,
        onboardingPending: true,
      },
      suggestedTitle: isFirstMessage
        ? `Resume check (${req.fileName || "PDF"})`
        : undefined,
    };
  }

  // --------------------------------------------------------------------------
  // 2. CONFIRM ONBOARDING -> START PERSONALIZED DISCOVERY IMMEDIATELY
  // --------------------------------------------------------------------------
  if (req.action === "confirm_onboarding") {
    const updatedProfile = await getFullCandidateProfile();
    const remaining = computeOnboardingGaps(updatedProfile);
    if (remaining.missingPreferences.length > 0 || remaining.unconfirmedCount > 0) {
      const qs = formatGapQuestions(
        remaining.missingPreferences,
        remaining.unconfirmedCount
      );
      return {
        replyText: `Updated! Just ${qs.length} remaining item(s) to confirm:\n${qs
          .map((q) => `- ${q}`)
          .join("\n")}`,
        attachments: [
          {
            type: "resume_onboarding",
            fileName: updatedProfile.activeResume?.originalName || "Candidate Profile",
            summaryNote: "Saved your latest updates cleanly.",
            unconfirmedCount: remaining.unconfirmedCount,
            missingPreferences: remaining.missingPreferences,
            warnings: [],
          },
        ],
        nextContext: { ...context, onboardingPending: true },
      };
    }

    const { workspace, results, syncReport } = await runQualifiedSearch("");
    const top = results.slice(0, 6);
    return {
      replyText: top.length
        ? `Your profile and Indian job-search preferences are confirmed. Found **${top.length}** verified qualifying opportunities (strictly filtered from ${workspace.exclusionSummary.totalDiscovered} scanned listings):`
        : workspace.exclusionSummary.totalDiscovered === 0
          ? `Your profile and preferences are confirmed. I checked the available job sources, but no listings are in the discovery store yet${syncReport ? ` (${syncReport.retrievedCount} returned by the latest sync)` : ""}. Try Refresh in Job Intelligence and I’ll match the results against your resume.`
          : `Your profile and preferences are confirmed. **0 of ${workspace.exclusionSummary.totalDiscovered}** scanned listings passed the current location, verification, and eligibility checks. You can adjust your location or job type, or paste a job link to assess it directly.`,
      attachments:
        top.length > 0
          ? [{ type: "jobs", title: "Qualified Matches", jobs: top }]
          : [],
      nextContext: {
        ...context,
        onboardingPending: false,
        lastShownJobIds: top.map((j) => j.id),
        focusedJobId: top[0]?.id ?? null,
      },
    };
  }

  // --------------------------------------------------------------------------
  // 3. LINKEDIN JOB INTELLIGENCE & RECRUITER DISCOVERY (PASTE LINK / MANUAL)
  // --------------------------------------------------------------------------
  if (inspectLink) {
    const targetUrl = extractedUrl || pending?.url || "";
    const manualDesc = req.manualDescription?.trim() || (isPastedDescription ? text : "");

    if (!targetUrl) {
      return {
        replyText: "Please paste a valid LinkedIn job posting URL.",
        attachments: [],
        nextContext: context,
      };
    }

    const fields = jobDescriptionFields(manualDesc);
    const outcome = await runLinkedInIntelligencePipeline({
      url: targetUrl,
      manualDescription: manualDesc || undefined,
      screenshotBase64: req.screenshotBase64,
      screenshotMimeType: req.screenshotMimeType,
      titleHint: req.jobTitle || fields.title || (resumePending ? pending?.title : undefined),
      companyHint: req.company || fields.company || (resumePending ? pending?.company : undefined),
      locationHint: req.locationHint || fields.location,
      posterNameHint: req.posterName,
      posterRoleHint: req.posterRole,
      posterLinkedinUrlHint: req.posterLinkedinUrl,
      officialApplicationUrlHint: req.officialApplyUrl,
    });

    if (outcome.status === "invalid_url") {
      return {
        replyText: `${outcome.error}\n\n- **Reason:** ${outcome.reason}\n- **Accepted formats:** \`linkedin.com/jobs/view/...\` or \`linkedin.com/jobs/search/?currentJobId=...\``,
        attachments: [],
        nextContext: context,
      };
    }

    if (outcome.status === "needs_manual_input") {
      const shortLink = formatCompactUrl(outcome.canonicalUrl);
      return {
        replyText: `Saved [${shortLink}](${outcome.canonicalUrl}). ${outcome.accessNote}`,
        attachments: [
          {
            type: "linkedin_manual_prompt",
            submittedUrl: outcome.submittedUrl,
            canonicalUrl: outcome.canonicalUrl,
            linkedinJobId: outcome.linkedinJobId,
            accessNote: outcome.accessNote,
            partialTitle: outcome.partialTitle,
            partialCompany: outcome.partialCompany,
          },
        ],
        nextContext: {
          ...context,
          focusedJobId: null, focusedLinkedinJobId: null, lastShownJobIds: [],
          lastDraftedEmail: null, lastPublicRecruiterLookup: null, lastRecruiterIndex: 0,
          pendingManualUrl: {
            url: outcome.submittedUrl,
            canonicalUrl: outcome.canonicalUrl,
            linkedinJobId: outcome.linkedinJobId,
            title: req.jobTitle || outcome.partialTitle,
            company: req.company || outcome.partialCompany,
          },
        },
        suggestedTitle: isFirstMessage ? `LinkedIn (${shortLink})` : undefined,
      };
    }

    const r = outcome.report;
    const contact = r.companyIntelligence.vacancyClassification !== "Excluded due to serious risk" && r.emails.find((e) => e.confidenceLabel === "Verified public source" &&
      (e.isGenericInbox || e.recruiterName.toLowerCase() === r.recruiters[0]?.name.toLowerCase()));
    const contactLine = contact
      ? `**${contact.isGenericInbox ? 'Company contact' : 'Recruiter contact'}:** ${contact.email} · ${contact.confidenceLabel} ([source](${contact.sourceUrl}))`
      : r.companyIntelligence.vacancyClassification === "Excluded due to serious risk"
        ? "This vacancy failed verification. Avoid sending personal information."
        : '**Email:** No verified email for the primary contact. Use the official application route or recruiter profile.';
    const deterministic = [
      `**${r.overview.title}** · **${r.overview.company}** (${r.overview.location} · ${r.overview.workArrangement})`,
      `- **Compatibility:** ${r.compatibility.overallAssessment} (${r.compatibility.eligibilityVerdict}) — Matched: ${r.compatibility.matchedSkills.slice(0, 4).join(", ") || "none"}; Missing: ${r.compatibility.missingSkills.slice(0, 3).join(", ") || "none"}.`,
      `- **Company & Vacancy:** ${r.companyIntelligence.vacancyClassification} (domain ${r.companyIntelligence.officialDomain || "unverified"} · ${r.companyIntelligence.reputationStatus}).`,
      `- **Recruiter:** ${r.recruiters[0] ? `${r.recruiters[0].name} (${r.recruiters[0].designation})` : "No public recruiter profile disclosed"}.`,
    ].join("\n");

    const polished = await maybePolishReplyWithLlm(deterministic, text, {
      title: r.overview.title,
      company: r.overview.company,
      compatibility: r.compatibility,
      vacancyClassification: r.companyIntelligence.vacancyClassification,
      recruiterCount: r.recruiters.length,
      emailNote: r.emailDiscoveryNote,
    });

    return {
      replyText: `${polished}\n\n${contactLine}`,
      attachments: [
        {
          type: "linkedin_intelligence",
          report: r,
          screenshotPreviewName: req.screenshotName,
        },
      ],
      nextContext: {
        ...context,
        pendingManualUrl: null,
        lastDraftedEmail: null, lastPublicRecruiterLookup: null,
        focusedLinkedinJobId: r.jobId,
        focusedJobId: r.jobId,
        lastRecruiterIndex: 0,
        lastShownJobIds: [
          r.jobId,
          ...context.lastShownJobIds.filter((x) => x !== r.jobId),
        ].slice(0, 10),
      },
      suggestedTitle: isFirstMessage
        ? `${r.overview.company}: ${r.overview.title}`.slice(0, 56)
        : undefined,
    };
  }

  // --------------------------------------------------------------------------
  // 3B. CONTEXT-AWARE LINKEDIN INTELLIGENCE FOLLOW-UPS (SECTION 9)
  // --------------------------------------------------------------------------
  if (intent === "general" && !appliedOnboarding) {
    return {
      replyText: await respondToGeneralMessage(text, history, req.reports, context, onText),
      attachments: [],
      nextContext: context,
      suggestedTitle: isFirstMessage ? text.slice(0, 48) : undefined,
    };
  }

  const selectedId = resolveConversationJobId(text, req.jobId, context);
  if (selectedId && selectedId !== context.focusedJobId) {
    context = { ...context, focusedJobId: selectedId, lastRecruiterIndex: 0, lastPublicRecruiterLookup: null, lastDraftedEmail: null,
      focusedLinkedinJobId: selectedId === context.focusedLinkedinJobId ? selectedId : null };
  }
  if (!selectedId && ['inspect', 'eligibility', 'recruiter', 'next_recruiter', 'email_lookup', 'email', 'interview'].includes(intent)) {
    return { replyText: 'Which job should I use? Paste a job link or select a listed role first.', attachments: [], nextContext: context };
  }
  const activeLinkedInId = selectedId && (selectedId === context.focusedLinkedinJobId || req.jobId || req.reports?.has(selectedId))
    ? selectedId : undefined;
  const needsDossier = ['inspect', 'eligibility', 'recruiter', 'next_recruiter', 'email', 'email_lookup', 'trust', 'apply'].includes(intent);
  const activeDossier = activeLinkedInId && needsDossier
    ? (req.reports ? req.reports.get(activeLinkedInId) : await getSavedLinkedInDossierByJobId(activeLinkedInId))
    : null;

  if (activeDossier) {
    context = { ...context, focusedLinkedinJobId: activeDossier.jobId };
    if (activeDossier.companyIntelligence?.vacancyClassification === "Excluded due to serious risk" &&
        ["email", "recruiter", "next_recruiter", "email_lookup", "apply"].includes(intent)) {
      return { replyText: "This vacancy failed verification. Avoid applying or sharing personal details. Ask me to review the warning signs.", attachments: [], nextContext: context };
    }
    const verifiedAddress = (name: string) => activeDossier.emails.find((e) =>
      !e.isGenericInbox && e.confidenceLabel === "Verified public source" &&
      e.recruiterName.toLowerCase() === name.toLowerCase())?.email || "";
    if (intent === "recruiter") {
      const recruiter = activeDossier.recruiters[context.lastRecruiterIndex ?? 0];
      if (!recruiter) {
        return { replyText: activeDossier.recruiterDiscoveryNote || "No relevant public recruiting contact was found.", attachments: [], nextContext: context };
      }
      return {
        replyText: `**${recruiter.name}** — ${recruiter.designation}\n${recruiter.associationWithVacancy}`,
        attachments: [{
          type: "recruiter",
          lookup: {
            jobId: activeDossier.jobId, company: activeDossier.overview.company,
            roleTitle: activeDossier.overview.title,
            findings: [{
              name: recruiter.name, role: recruiter.designation,
              email: verifiedAddress(recruiter.name),
              profileUrl: recruiter.linkedinProfileUrl, sourceUrl: recruiter.evidenceSourceUrl,
              sourceLabel: recruiter.evidenceSource, confidence: "medium",
              notes: recruiter.associationWithVacancy,
            }],
            checkedSources: activeDossier.recruiterCheckedSources.map((s) => `${s.label}: ${s.note}`),
            summaryNote: "Contact from the saved job report.",
          },
        }],
        nextContext: { ...context, focusedJobId: activeDossier.jobId, focusedLinkedinJobId: activeDossier.jobId },
      };
    }
    if (intent === "inspect") {
      return {
        replyText: `**${activeDossier.overview.title}** at **${activeDossier.overview.company}**\n- Eligibility: ${activeDossier.compatibility.eligibilityVerdict}\n- ${activeDossier.compatibility.primaryReason}`,
        attachments: [{ type: "linkedin_intelligence", report: activeDossier }],
        nextContext: context,
      };
    }
    if (intent === "eligibility" && /\bexperience\b/i.test(text)) {
      return {
        replyText: `**Experience requirement:** ${activeDossier.overview.experienceRequirements || "Not specified"}\n**Your fit:** ${activeDossier.compatibility.experienceCompatibility}`,
        attachments: [],
        nextContext: context,
      };
    }
    // 3B-1. "Find another recruiter"
    if (intent === "next_recruiter") {
      const nextIdx = (context.lastRecruiterIndex ?? 0) + 1;
      const altRecruiter = activeDossier.recruiters[nextIdx];
      if (altRecruiter) {
        return {
          replyText: `Found another relevant recruiting contact for **${activeDossier.overview.title}** at **${activeDossier.overview.company}**:\n- **${altRecruiter.name}** — ${altRecruiter.designation} (${altRecruiter.relevanceLabel})\n- **Evidence:** ${altRecruiter.associationWithVacancy} ([source](${altRecruiter.evidenceSourceUrl})).`,
          attachments: [
            {
              type: "recruiter",
              lookup: {
                jobId: activeDossier.jobId,
                company: activeDossier.overview.company,
                roleTitle: activeDossier.overview.title,
                findings: [
                  {
                    name: altRecruiter.name,
                    role: altRecruiter.designation,
                    email: verifiedAddress(altRecruiter.name),
                    profileUrl: altRecruiter.linkedinProfileUrl,
                    sourceUrl: altRecruiter.evidenceSourceUrl,
                    sourceLabel: altRecruiter.evidenceSource,
                    confidence: "medium",
                    notes: altRecruiter.associationWithVacancy,
                  },
                ],
                checkedSources: activeDossier.recruiterCheckedSources.map(
                  (s) => `${s.label}: ${s.note}`
                ),
                summaryNote: `Showing contact #${nextIdx + 1} of ${activeDossier.recruiters.length} vacancy-relevant contact(s).`,
              },
            },
          ],
          nextContext: {
            ...context,
            lastRecruiterIndex: nextIdx,
          },
        };
      }

      return {
        replyText:
          activeDossier.recruiters.length <= 1
            ? `No other verified recruiting contacts were found for **${activeDossier.overview.company}** on permitted sources (${activeDossier.recruiters.length} found). KOKOMI excludes unrelated company employees rather than guessing.`
            : `You've reviewed all ${activeDossier.recruiters.length} relevant recruiting contact(s) found for **${activeDossier.overview.company}**. Check the Sources checked in your report or apply via the official portal.`,
        attachments: [],
        nextContext: context,
      };
    }

    // 3B-2. "Can you find their email?"
    if (intent === "email_lookup") {
      const topRecruiter =
        activeDossier.recruiters[context.lastRecruiterIndex ?? 0] ??
        activeDossier.recruiters[0];

      const addresses = activeDossier.emails.filter((e) => e.isGenericInbox ||
        e.recruiterName.toLowerCase() === topRecruiter?.name.toLowerCase());
      if (addresses.length === 0) {
        return {
          replyText: `**Email status: Unavailable** — No publicly disclosed corporate email was found for **${
            topRecruiter?.name || activeDossier.overview.company
          }** across accessible company pages.\n- ${
            topRecruiter?.linkedinProfileUrl
              ? `Reach out via [LinkedIn profile](${topRecruiter.linkedinProfileUrl})`
              : "Check the company LinkedIn page"
          } or submit directly on the ${
            activeDossier.overview.officialApplicationUrl
              ? `[official portal](${activeDossier.overview.officialApplicationUrl})`
              : "official career site"
          }.`,
          attachments: [],
          nextContext: context,
        };
      }

      const emailLines = addresses.map((e) => {
        const source = e.sourceUrl ? `[source](${e.sourceUrl})` : e.sourceName;
        return `- ${e.isGenericInbox ? "Company inbox" : e.recruiterName} · ${e.email} · **${e.confidenceLabel}** · ${source}\n  ${e.mailboxVerificationNote}`;
      }).join("\n");
      const note = topRecruiter && !verifiedAddress(topRecruiter.name)
        ? `No verified personal work address for **${topRecruiter.name}**.\n` : "";
      return {
        replyText: `${note}${emailLines}`,
        attachments: [],
        nextContext: context,
      };
    }

    // 3B-3. "Write a shorter email" / "Make it more professional" / "Generate recruiter email"
    if (intent === "email") {
      if (!activeDossier.recruiters.length && /\b(this recruiter|that recruiter|them|their)\b/i.test(text)) {
        return { replyText: 'No recruiter is selected yet. Ask me to find a recruiter for this job first.', attachments: [], nextContext: context };
      }
      const requestedTone =
        req.tone ||
        (/\b(shorter|short|brief|concise)\b/i.test(lower)
          ? "short"
          : /\b(professional|formal)\b/i.test(lower)
            ? "professional"
            : /\b(warm|friendly)\b/i.test(lower)
              ? "warm"
              : "concise");

      const focusedRec =
        activeDossier.recruiters[context.lastRecruiterIndex ?? 0] ??
        activeDossier.recruiters[0] ??
        null;

      const generated = generateLinkedInRecruiterEmail({
        report: activeDossier,
        profile,
        tone: requestedTone,
        recruiterOverride: focusedRec,
      });

      const recipientLine =
        generated.recipientEmail && generated.recipientConfidence !== "Unavailable"
          ? `${generated.recipientEmail} (${generated.recipientConfidence})`
          : `No verified email available (${generated.recipientConfidence})`;

      return {
        replyText: `Prepared a **${requestedTone}** outreach draft for **${activeDossier.overview.title}** at **${activeDossier.overview.company}** addressed to **${generated.recipientName}**.\n- **Recipient:** ${recipientLine}\n- **Safety:** Review and approve below before sending; nothing is sent automatically.`,
        attachments: [
          {
            type: "email_draft",
            jobId: activeDossier.jobId,
            title: activeDossier.overview.title,
            company: activeDossier.overview.company,
            recipientEmail: generated.recipientEmail,
            recipientName: generated.recipientName,
            subject: generated.subject,
            body: generated.body,
            recipientNote: generated.recipientSource,
            confidenceLabel: generated.recipientConfidence,
            recipientSource: generated.recipientSource,
            applicationUrl:
              activeDossier.overview.officialApplicationUrl ||
              activeDossier.canonicalLinkedinUrl,
          },
        ],
        nextContext: {
          ...context,
          lastDraftedEmail: generated,
        },
      };
    }

    // 3B-4. "Am I eligible?" / "What skills am I missing?"
    if (intent === "eligibility") {
      const c = activeDossier.compatibility;
      return {
        replyText: `**Eligibility Verdict:** **${c.eligibilityVerdict}** (${c.overallAssessment})\n- **Primary reason:** ${c.primaryReason}\n- **Matched confirmed skills:** ${c.matchedSkills.join(", ") || "None matched"}\n- **Missing skills:** ${c.missingSkills.join(", ") || "None listed"}\n- **Experience & Education:** ${c.experienceCompatibility} · ${c.educationCompatibility}\n- **Location fit:** ${c.locationCompatibility}`,
        attachments: [],
        nextContext: context,
      };
    }

    // 3B-5. "Is this company trustworthy?"
    if (
      /\b(trustworthy|legit|legitimate|scam|fake|reputation|reviews?|company\s+trust|safe\s+to\s+apply)\b/i.test(
        lower
      )
    ) {
      const ci = activeDossier.companyIntelligence;
      const reviewSummary = ci.reviewSources
        .map(
          (rs) =>
            `${rs.sourceName}: ${rs.rating ? `${rs.rating} (${rs.reviewCount || "rated"})` : rs.accessStatus}`
        )
        .join(" · ");
      return {
        replyText: `**Company & Vacancy Trust — ${ci.officialName}**\n- **Company Identity:** ${ci.domainVerified ? `Official domain verified (${ci.officialDomain})` : "Domain unverified"} · ${ci.reputationStatus}\n- **Vacancy Verification (independent check):** **${ci.vacancyClassification}** — ${ci.consistencyNotes}\n- **Review Sources Checked:** ${reviewSummary}\n- **Note:** ${ci.overallSentimentNote}`,
        attachments: [],
        nextContext: context,
      };
    }

    // 3B-6. "Help me apply"
    if (/\b(help\s+me\s+apply|how\s+to\s+apply|apply\s+now)\b/i.test(lower)) {
      const prepTarget =
        activeDossier.overview.officialApplicationUrl ||
        activeDossier.canonicalLinkedinUrl;
      return {
        replyText: `Application plan for **${activeDossier.overview.title}** at **${activeDossier.overview.company}**:\n- **Destination:** [Apply portal](${prepTarget}) (${activeDossier.companyIntelligence.applicationUrlStatus})\n- **Compatibility:** ${activeDossier.compatibility.eligibilityVerdict} (${activeDossier.compatibility.overallAssessment})\n- **Next actions:** Ask me to **Draft an email**, **Track this application**, or **Prepare interview questions** anytime — or inspect the full [Prep pack](/discover?job=${encodeURIComponent(activeDossier.jobId)}).`,
        attachments: [],
        nextContext: context,
      };
    }
  }

  // --------------------------------------------------------------------------
  // 4. WORKSPACE DATA FOR FOLLOW-UP ACTIONS ON REFERENCED JOBS
  // --------------------------------------------------------------------------
  const workspace = await getDiscoveryWorkspaceData();
  const referenced = await resolveReferencedJobs(
    text,
    req.jobId,
    context,
    workspace.opportunities,
    profile
  );

  if (intent === "inspect" || intent === "eligibility") {
    const target = referenced[0];
    if (!target) {
      return { replyText: "Which job should I check? Paste a job link or select a listed role.", attachments: [], nextContext: context };
    }
    if (intent === "eligibility" && /\bexperience\b/i.test(text)) {
      return {
        replyText: `**Experience requirement:** ${target.experienceRequirements || "Not specified"}\n**Your confirmed experience:** ${profile.experienceConfirmed && profile.yearsExperience !== null ? `${profile.yearsExperience} years` : "Not confirmed"}`,
        attachments: [], nextContext: { ...context, focusedJobId: target.id },
      };
    }
    return {
      replyText: `**${target.title}** at **${target.company}**\n**Eligibility:** ${target.eligibility.verdict}\n${target.eligibility.reasons.map((r) => `- ${r}`).join("\n")} `,
      attachments: [{ type: "jobs", title: "Job analysis", jobs: [target] }],
      nextContext: { ...context, focusedJobId: target.id },
    };
  }

  // 4a. COMPARE TWO OPPORTUNITIES
  if (/\bcompare\b/i.test(lower)) {
    if (referenced.length < 2) {
      return {
        replyText:
          "Show at least two qualifying opportunities first (or paste a second job link) so I can compare them side by side.",
        attachments: [],
        nextContext: context,
      };
    }
    const [a, b] = referenced;
    const summary = `Comparison between **${a.company} — ${a.title}** (${a.relevanceScore}% fit, ${a.location}) and **${b.company} — ${b.title}** (${b.relevanceScore}% fit, ${b.location}):\n- **Matched confirmed skills:** #1 matches ${a.matchedSkills.length}, #2 matches ${b.matchedSkills.length}.\n- **Missing skills:** #1 missing ${a.missingSkills.slice(0, 3).join(", ") || "none listed"}; #2 missing ${b.missingSkills.slice(0, 3).join(", ") || "none listed"}.\n- **Trust & Eligibility:** #1 is ${a.verificationStatus} (${a.eligibility.verdict}); #2 is ${b.verificationStatus} (${b.eligibility.verdict}).`;

    return {
      replyText: await maybePolishReplyWithLlm(summary, text, { a, b }),
      attachments: [{ type: "comparison", jobs: [a, b] }],
      nextContext: context,
    };
  }

  // 4b. DRAFT APPLICATION EMAIL (checked before recruiter lookup so "email for this job" routes cleanly)
  if (intent === "email") {
    const target = referenced[0];
    if (!target) {
      return {
        replyText:
          "Select or ask about a role first (for example: *“Draft an email for the second job”*) and I will prepare a personalized draft from your confirmed profile.",
        attachments: [],
        nextContext: context,
      };
    }
    const lookup = context.lastPublicRecruiterLookup?.jobId === target.id
      ? context.lastPublicRecruiterLookup : null;
    const prep = buildApplicationPrepPack(target, profile);
    const recipient = lookup?.findings[context.lastRecruiterIndex ?? 0];
    if (!recipient && /\b(this recruiter|that recruiter|them|their)\b/i.test(text)) {
      return { replyText: 'Which recruiter should I address? Ask me to find the recruiter for this job first.', attachments: [], nextContext: context };
    }
    const recipientNote = recipient
      ? `${recipient.name || 'Contact'}${recipient.email ? ` · ${recipient.email}` : ''} (${recipient.confidence}, ${recipient.sourceLabel}). Review before sending.`
      : prep.recruiterStatusNote;
    const body = recipient?.name
      ? prep.tailoredEmailBody.replace(/^Dear .+ Hiring Team,/, `Dear ${recipient.name},`)
      : prep.tailoredEmailBody;

    return {
      replyText: `Prepared a personalized email draft for **${target.title}** at **${target.company}** using only your confirmed profile skills and projects. Nothing has been sent — review and approve below before sending.`,
      attachments: [
        {
          type: "email_draft",
          jobId: target.id,
          title: target.title,
          company: target.company,
          recipientEmail: recipient?.email || "",
          recipientName: recipient?.name || "",
          subject: prep.tailoredEmailSubject,
          body,
          recipientNote,
          applicationUrl: prep.officialDestinationUrl,
        },
      ],
      nextContext: { ...context, focusedJobId: target.id, focusedLinkedinJobId: null },
    };
  }

  // 4c. FIND RECRUITER CONTACTS
  if (intent === "recruiter" || intent === "next_recruiter" || intent === "email_lookup") {
    const target = referenced[0];
    if (!target) {
      return {
        replyText:
          "Which role should I check? Run a quick search or paste a job link first.",
        attachments: [],
        nextContext: context,
      };
    }
    const cached = context.lastPublicRecruiterLookup?.jobId === target.id
      ? context.lastPublicRecruiterLookup : null;
    if (intent === 'next_recruiter' && !cached) {
      return { replyText: 'Find a recruiter for this job first, then I can show another contact.', attachments: [], nextContext: context };
    }
    const lookup = cached ?? await lookupPublicRecruiterContacts(target);
    const index = intent === 'next_recruiter' ? (context.lastRecruiterIndex ?? 0) + 1
      : cached ? context.lastRecruiterIndex ?? 0 : 0;
    const finding = lookup.findings[index];
    if (!finding) {
      return {
        replyText: intent === 'next_recruiter' ? 'No additional contact is available in the saved results.' : lookup.summaryNote,
        attachments: [], nextContext: { ...context, lastPublicRecruiterLookup: lookup },
      };
    }
    const nextContext = { ...context, focusedJobId: target.id, focusedLinkedinJobId: null,
      lastPublicRecruiterLookup: lookup, lastRecruiterIndex: index };
    if (intent === 'email_lookup') {
      return {
        replyText: finding.email ? `${finding.name || 'Contact'}: ${finding.email} (${finding.confidence}, ${finding.sourceLabel}).`
          : 'No public email is available for this contact.',
        attachments: [], nextContext,
      };
    }
    return {
      replyText: `Checked accessible sources for **${target.title}** at **${target.company}**: ${lookup.summaryNote}`,
      attachments: [{ type: 'recruiter', lookup: { ...lookup, findings: [finding] } }],
      nextContext,
    };
  }

  // 4d. INTERVIEW PREP
  if (intent === "interview") {
    const target = referenced[0];
    if (!target) {
      return {
        replyText:
          "Tell me which role you want to prepare for (or paste its link) and I will tailor an interview checklist around your confirmed projects and skill gaps.",
        attachments: [],
        nextContext: context,
      };
    }
    const prep = buildApplicationPrepPack(target, profile);
    return {
      replyText: `Here is your focused interview preparation plan for **${target.title}** at **${target.company}**, grounded in your confirmed skills and the missing listed requirements:`,
      attachments: [
        {
          type: "interview_prep",
          jobId: target.id,
          title: target.title,
          company: target.company,
          checklist: prep.interviewPrepChecklist,
          missingSkills: target.missingSkills,
        },
      ],
      nextContext: { ...context, focusedJobId: target.id },
    };
  }

  // 4e. TRACK APPLICATION (SQLITE)
  if (
    req.action === "track_application" ||
    /\b(track|save application|add.*tracker|already applied|i submitted)\b/i.test(
      lower
    )
  ) {
    const target = referenced[0];
    if (!target) {
      return {
        replyText:
          "Tell me which opportunity to track (for example: *“Track the first job”*) and I will save it to your SQLite Applications pipeline.",
        attachments: [],
        nextContext: context,
      };
    }

    const explicitSubmitted = /\b(i submitted|already applied|i applied|confirm submission)\b/i.test(
      lower
    );
    const status: TrackedApplicationStatus = explicitSubmitted
      ? "Submitted"
      : "Preparing";

    const userId = await getCurrentUserId();
    const existingApp = await prisma.trackedApplication.findFirst({
      where: { userId, discoveredJobId: target.id },
    });

    const prep = buildApplicationPrepPack(target, profile);
    const now = new Date();
    const row = existingApp
      ? await prisma.trackedApplication.update({
          where: { id: existingApp.id },
          data: {
            ...(explicitSubmitted
              ? {
                  status: "Submitted",
                  submissionConfirmed: true,
                  submittedAt: existingApp.submittedAt || now,
                }
              : {}),
          },
        })
      : await prisma.trackedApplication.create({
          data: {
            userId,
            discoveredJobId: target.id,
            title: target.title,
            company: target.company,
            location: target.location,
            applicationUrl: prep.officialDestinationUrl,
            status,
            submissionConfirmed: explicitSubmitted,
            submittedAt: explicitSubmitted ? now : null,
            deadline: target.expiresAt ? new Date(target.expiresAt) : null,
            followUpDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
            prepDataJson: JSON.stringify(prep),
            historyJson: JSON.stringify([
              {
                id: `evt-${now.getTime()}`,
                date: now.toISOString(),
                label: explicitSubmitted
                  ? "User confirmed submission via KOKOMI Chat"
                  : "Saved to Applications tracker from KOKOMI Chat (Preparing)",
              },
            ]),
          },
        });

    const appItem = {
      id: row.id,
      discoveredJobId: row.discoveredJobId,
      title: row.title,
      company: row.company,
      location: row.location,
      applicationUrl: row.applicationUrl,
      recruiterName: row.recruiterName,
      recruiterEmail: row.recruiterEmail,
      recruiterSource: row.recruiterSource,
      status: row.status as TrackedApplicationStatus,
      submissionConfirmed: row.submissionConfirmed,
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
      deadline: row.deadline ? row.deadline.toISOString() : null,
      followUpDate: row.followUpDate ? row.followUpDate.toISOString() : null,
      followUpDone: row.followUpDone,
      notes: row.notes,
      prepData: prep,
      history: JSON.parse(row.historyJson),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };

    return {
      replyText: explicitSubmitted
        ? `Recorded your confirmed submission for **${target.title}** at **${target.company}** with a 7-day follow-up reminder.`
        : `Added **${target.title}** at **${target.company}** to your SQLite tracker as **Preparing**. Confirm once you actually submit on the official portal.`,
      attachments: [
        {
          type: "application_tracked",
          application: appItem,
          note: explicitSubmitted
            ? "Submission confirmed and saved."
            : "Saved in preparation state until you explicitly confirm submission.",
        },
      ],
      nextContext: { ...context, focusedJobId: target.id },
    };
  }

  // --------------------------------------------------------------------------
  // 5. NATURAL CONVERSATIONAL DISCOVERY / FILTERING (DEFAULT)
  // --------------------------------------------------------------------------
  if (gaps.missingPreferences.length > 0) {
    const qs = formatGapQuestions(
      gaps.missingPreferences,
      gaps.unconfirmedCount
    );
    return {
      replyText: `Before I surface personalized India opportunities, confirm your baseline details so I never show irrelevant roles:\n${qs
        .map((q) => `- ${q}`)
        .join("\n")}\n\nYou can attach a PDF resume below, confirm preferences inline, or paste any job link directly to inspect it right away.`,
      attachments: [
        {
          type: "resume_onboarding",
          fileName: profile.activeResume?.originalName || "No resume uploaded yet",
          summaryNote:
            "Complete the remaining confirmation fields below to unlock strict job discovery.",
          unconfirmedCount: gaps.unconfirmedCount,
          missingPreferences: gaps.missingPreferences,
          warnings: [],
        },
      ],
      nextContext: { ...context, onboardingPending: true },
      suggestedTitle: isFirstMessage ? "Profile setup & job search" : undefined,
    };
  }

  const { workspace: ws, results, appliedFilters, syncReport } = await runQualifiedSearch(text, workspace);
  const top = results.slice(0, 6);

  if (top.length === 0) {
    const bd = ws.exclusionSummary.reasonsBreakdown;
    if (ws.exclusionSummary.totalDiscovered === 0) {
      const retrieved = syncReport?.retrievedCount ?? 0;
      const sourceSummary = syncReport?.sourceResults
        .filter((source) => source.accessStatus !== "retrieved" || source.retrieved === 0)
        .slice(0, 3)
        .map((source) => `${source.displayName}: ${source.statusMessage}`)
        .join("; ");
      return {
        replyText: `I used your confirmed resume profile and checked the available job sources, but there are no listings in the discovery store yet${syncReport ? ` (${retrieved} returned by the latest sync)` : ""}. ${sourceSummary || "Try Refresh in Job Intelligence, then I can match the listings against your skills, experience, and preferences."}`,
        attachments: [],
        nextContext: context,
        suggestedTitle: isFirstMessage ? text.slice(0, 48) : undefined,
      };
    }
    const msg = `No scanned opportunities matched all filters${
      appliedFilters.length ? ` (${appliedFilters.join(" · ")})` : ""
    }.\n\nStrict backend policy checked **${ws.exclusionSummary.totalDiscovered}** real listings (${bd.outsideIndiaOrRemoteRestricted} outside India/remote-restricted, ${bd.unverifiedSource} unverified, ${bd.suspiciousFlagged} suspicious, ${bd.eligibilityMismatch} experience/eligibility mismatch). Try relaxing a city/internship filter or paste any job link directly.`;

    return {
      replyText: msg,
      attachments: [],
      nextContext: context,
      suggestedTitle: isFirstMessage ? text.slice(0, 48) : undefined,
    };
  }

  const topHighlight = top
    .slice(0, 2)
    .map((o, i) => `#${i + 1} **${o.company}** — ${o.title} (${o.relevanceScore}% · ${o.location})`)
    .join("; ");

  const deterministicSearchReply = [
    `Found **${results.length}** verified qualifying match${results.length === 1 ? "" : "es"}${appliedFilters.length ? ` (${appliedFilters.join(" · ")})` : ""} from **${ws.exclusionSummary.totalDiscovered}** scanned listings.`,
    `- **Top matches:** ${topHighlight}.`,
    `- **Next:** Narrow by city/mode, check recruiter info, compare #1 vs #2, or open any role in [Discover Jobs](/discover?job=${encodeURIComponent(top[0].id)}).`,
  ].join("\n");

  return {
    replyText: await maybePolishReplyWithLlm(deterministicSearchReply, text, {
      appliedFilters,
      totalScanned: ws.exclusionSummary.totalDiscovered,
      qualifiedCount: results.length,
      topMatches: top.map((o) => ({
        title: o.title,
        company: o.company,
        location: o.location,
        score: o.relevanceScore,
      })),
    }),
    attachments: [
      {
        type: "jobs",
        title:
          appliedFilters.length > 0
            ? `Qualified Opportunities (${appliedFilters.join(" · ")})`
            : "Verified Qualifying Opportunities",
        jobs: top,
      },
    ],
    nextContext: {
      ...context,
      onboardingPending: false,
      focusedLinkedinJobId: null,
      lastPublicRecruiterLookup: null,
      lastDraftedEmail: null,
      lastShownJobIds: top.map((o) => o.id),
      focusedJobId: top[0]?.id ?? null,
    },
    suggestedTitle: isFirstMessage ? text.slice(0, 48) : undefined,
  };
}
