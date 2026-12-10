import { buildApplicationPrepPack } from "@/lib/application-assistant";
import { computeOnboardingGaps } from "@/lib/chat/service";
import { prisma } from "@/lib/db";
import { getDiscoveryWorkspaceData, hydrateOpportunity } from "@/lib/discovery/query-service";
import { lookupPublicRecruiterContacts } from "@/lib/discovery/recruiter-lookup";
import { inspectAndSaveJobUrl } from "@/lib/discovery/url-inspector";
import { getFullCandidateProfile } from "@/lib/profile-service";
import type {
  CandidateProfile,
  ChatAttachment,
  ChatConversationContext,
  DiscoveredOpportunity,
  OnboardingPreferenceGap,
  TrackedApplicationStatus,
} from "@/types/kokomi";

export interface ChatTurnRequest {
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
  jobTitle?: string;
  company?: string;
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
  if (gaps.includes("experienceConfirmation")) {
    qs.push(
      "Your **years of professional experience** and whether you are applying as a **fresher**."
    );
  }
  if (gaps.includes("preferredTitles")) {
    qs.push(
      "Your **target job roles/fields** (e.g., Frontend Developer, Software Engineer, Full Stack Developer)."
    );
  }
  if (gaps.includes("preferredLocations")) {
    qs.push(
      "Your **preferred Indian cities** (e.g., Bengaluru, Pune, Hyderabad, Noida)."
    );
  }
  if (gaps.includes("workModes")) {
    qs.push("Your **work mode preference** (Remote / Hybrid / On-site).");
  }
  if (gaps.includes("experienceLevel")) {
    qs.push("Your **experience level** (Entry, Mid, Senior).");
  }
  if (gaps.includes("education")) {
    qs.push(
      "Your **education & graduation year** (required to verify fresher/batch eligibility)."
    );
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

  return pool[0] ? [pool[0]] : [];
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
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!openAiKey && !geminiKey) return deterministicSummary;

  const systemPrompt = `You are KOKOMI, an approachable, intelligent, honest AI career assistant.
Rewrite the draft response below cleanly in concise Markdown so it sounds helpful and conversational while keeping 100% of factual constraints intact.
Rules: NEVER invent jobs, salaries, URLs, emails, recruiter names, review scores, or eligibility facts not present in VerifiedFacts JSON. Only keep references explicitly present.`;

  try {
    if (openAiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `User: ${userPrompt}\n\nVerifiedFacts: ${JSON.stringify(
                factSnapshot
              )}\n\nDraftReply:\n${deterministicSummary}`,
            },
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const out = json.choices?.[0]?.message?.content?.trim();
        if (out) return out;
      }
    } else if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `${systemPrompt}\n\nUser: ${userPrompt}\n\nVerifiedFacts: ${JSON.stringify(
                      factSnapshot
                    )}\n\nDraftReply:\n${deterministicSummary}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const out = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (out) return out;
      }
    }
  } catch {
    // Fall back safely to deterministic reply
  }

  return deterministicSummary;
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

/**
 * Main conversational orchestrator delegating strictly to KOKOMI's verified backend
 * services (Resume, Qualification, Re-verification, CompanyTrust, RecruiterLookup,
 * ApplicationPrep, and SQLite Tracker).
 */
export async function handleChatTurn(
  req: ChatTurnRequest,
  context: ChatConversationContext,
  isFirstMessage: boolean
): Promise<ChatTurnResult> {
  const text = req.message.trim();
  const lower = text.toLowerCase();
  let profile = await getFullCandidateProfile();
  if (context.onboardingPending && !req.action) {
    const applied = await tryApplyConversationalPreferences(text, profile);
    if (applied) {
      profile = await getFullCandidateProfile();
    }
  }
  const gaps = computeOnboardingGaps(profile);

  // Helper to run strict qualified discovery with optional natural-language refinements
  const runQualifiedSearch = async (filterText: string) => {
    const workspace = await getDiscoveryWorkspaceData();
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

    return { workspace, results, appliedFilters };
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
      const { workspace, results } = await runQualifiedSearch("");
      const top = results.slice(0, 6);
      const reply = top.length
        ? `I parsed **${req.fileName || "your resume"}** and confirmed your profile is already complete (no repeated questions needed). Here are **${top.length}** verified qualifying opportunities matching your profile in India:`
        : `I parsed **${req.fileName || "your resume"}**. Your profile is already confirmed! Right now, **0 of ${workspace.exclusionSummary.totalDiscovered}** discovered roles passed all strict India, verification, and skill checks. You can paste a specific job link below or broaden preferred cities cleanly.`;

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

    const { workspace, results } = await runQualifiedSearch("");
    const top = results.slice(0, 6);
    return {
      replyText: top.length
        ? `Your profile and Indian job-search preferences are confirmed. Found **${top.length}** verified qualifying opportunities (strictly filtered from ${workspace.exclusionSummary.totalDiscovered} scanned listings):`
        : `Your profile and preferences are confirmed. **0 of ${workspace.exclusionSummary.totalDiscovered}** scanned listings met every strict India, verification, and eligibility rule — paste any job link anytime to evaluate it directly.`,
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
  // 3. PASTE JOB LINK (OR PENDING MANUAL JD CONTINUATION)
  // --------------------------------------------------------------------------
  const extractedUrl = req.url?.trim() || text.match(/https?:\/\/[^\s)>]+/i)?.[0];
  const isManualContinuation =
    Boolean(context.pendingManualUrl) &&
    (Boolean(req.manualDescription?.trim()) || text.length > 100);

  if (req.action === "paste_url" || extractedUrl || isManualContinuation) {
    const targetUrl =
      extractedUrl || context.pendingManualUrl?.url || req.url || "";
    const manualDesc =
      req.manualDescription?.trim() ||
      (isManualContinuation && !extractedUrl ? text : "");

    if (!targetUrl) {
      return {
        replyText:
          "Please include a valid `http://` or `https://` job URL so I can inspect the posting.",
        attachments: [],
        nextContext: context,
      };
    }

    const inspection = await inspectAndSaveJobUrl({
      url: targetUrl,
      title: req.jobTitle || context.pendingManualUrl?.title,
      company: req.company || context.pendingManualUrl?.company,
      manualDescription: manualDesc || undefined,
    });

    if (inspection.needsManualDescription) {
      return {
        replyText: `I preserved the link (**${targetUrl}**) without bypassing any login or site restrictions.\n\n**${inspection.accessNote}**\n\nPaste the job description text right here in chat (plus role/company if not in the text) and I will extract the skills, verify eligibility, check recruiter evidence, and draft an email.`,
        attachments: [
          {
            type: "job_inspection",
            submittedUrl: targetUrl,
            needsManualDescription: true,
            accessNote: inspection.accessNote,
            responsibilities: [],
          },
        ],
        nextContext: {
          ...context,
          pendingManualUrl: {
            url: targetUrl,
            title: req.jobTitle,
            company: req.company,
          },
        },
        suggestedTitle: isFirstMessage ? "Inspect job link" : undefined,
      };
    }

    const opp = inspection.opportunity!;
    const rec = inspection.recruiterLookup!;
    const deterministic = [
      `Analyzed **${opp.title}** at **${opp.company}** (${opp.location || "Unspecified"} · ${opp.workArrangement}).`,
      `- **Verification & Company Trust:** Vacancy is **${opp.verificationStatus}**; employer domain is **${opp.companyTrust?.reputationStatus || "unverified"}** (reviews: ${opp.companyTrust?.reviewsStatus || "unavailable"}).`,
      `- **Qualification & Fit:** ${opp.qualificationPassed ? "Passes your strict India & profile qualification checks." : `Excluded from normal feed: ${opp.exclusionReasons[0]}`}`,
      `- **Recruiter Check:** ${rec.summaryNote}`,
    ].join("\n");

    const polished = await maybePolishReplyWithLlm(deterministic, text, {
      title: opp.title,
      company: opp.company,
      verificationStatus: opp.verificationStatus,
      companyTrust: opp.companyTrust,
      qualificationPassed: opp.qualificationPassed,
      exclusionReasons: opp.exclusionReasons,
      matchedSkills: opp.matchedSkills,
      missingSkills: opp.missingSkills,
      recruiterSummary: rec.summaryNote,
    });

    return {
      replyText: polished,
      attachments: [
        {
          type: "job_inspection",
          submittedUrl: inspection.submittedUrl,
          needsManualDescription: false,
          accessNote: inspection.accessNote,
          opportunity: opp,
          responsibilities: inspection.responsibilities,
          recruiterLookup: rec,
        },
      ],
      nextContext: {
        ...context,
        pendingManualUrl: null,
        lastShownJobIds: [opp.id, ...context.lastShownJobIds.filter((x) => x !== opp.id)].slice(0, 10),
        focusedJobId: opp.id,
      },
      suggestedTitle: isFirstMessage ? `${opp.company}: ${opp.title}` : undefined,
    };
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
  if (
    req.action === "draft_email" ||
    /\b(draft|write.*email|application email|cover letter|cold email|outreach)\b/i.test(
      lower
    )
  ) {
    const target = referenced[0];
    if (!target) {
      return {
        replyText:
          "Select or ask about a role first (for example: *“Draft an email for the second job”*) and I will prepare a personalized draft from your confirmed profile.",
        attachments: [],
        nextContext: context,
      };
    }
    const lookup = await lookupPublicRecruiterContacts(target);
    const prep = buildApplicationPrepPack(target, profile);
    const recipient = lookup.findings.find((f) => f.email);
    const recipientNote = recipient
      ? `Found public contact ${recipient.email} (${recipient.confidence} confidence, ${recipient.sourceLabel}). Review before sending.`
      : prep.recruiterStatusNote;

    return {
      replyText: `Prepared a personalized email draft for **${target.title}** at **${target.company}** using only your confirmed profile skills and projects. Nothing has been sent — review and approve below before sending.`,
      attachments: [
        {
          type: "email_draft",
          jobId: target.id,
          title: target.title,
          company: target.company,
          subject: prep.tailoredEmailSubject,
          body: prep.tailoredEmailBody,
          recipientNote,
          applicationUrl: prep.officialDestinationUrl,
        },
      ],
      nextContext: { ...context, focusedJobId: target.id },
    };
  }

  // 4c. FIND RECRUITER CONTACTS
  if (
    req.action === "find_recruiter" ||
    /\b(recruiter|hiring manager|contact info|who is hiring|find.*recruiter|find.*contact)\b/i.test(
      lower
    )
  ) {
    const target = referenced[0];
    if (!target) {
      return {
        replyText:
          "Which role should I check? Run a quick search or paste a job link first.",
        attachments: [],
        nextContext: context,
      };
    }
    const lookup = await lookupPublicRecruiterContacts(target);
    return {
      replyText: `Checked accessible sources for **${target.title}** at **${target.company}**: ${lookup.summaryNote}`,
      attachments: [{ type: "recruiter", lookup }],
      nextContext: { ...context, focusedJobId: target.id },
    };
  }

  // 4d. INTERVIEW PREP
  if (
    req.action === "interview_prep" ||
    /\b(interview|prepare|prep for|study plan)\b/i.test(lower)
  ) {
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

    const existingApp = await prisma.trackedApplication.findFirst({
      where: { discoveredJobId: target.id },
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
  if (gaps.missingPreferences.length > 0 && !profile.experienceConfirmed) {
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

  const { workspace: ws, results, appliedFilters } = await runQualifiedSearch(text);
  const top = results.slice(0, 6);

  if (top.length === 0) {
    const bd = ws.exclusionSummary.reasonsBreakdown;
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

  const deterministicSearchReply = `Found **${results.length}** verified qualifying opportunity match${
    results.length === 1 ? "" : "es"
  }${
    appliedFilters.length ? ` (${appliedFilters.join(" · ")})` : ""
  } out of **${ws.exclusionSummary.totalDiscovered}** discovered listings (all filtered through verified employer/ATS status, India eligibility, and your confirmed profile). Ask me to filter by city, inspect #1/#2, check recruiter info, compare two jobs, draft an email, or track your application.`;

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
      lastShownJobIds: top.map((o) => o.id),
      focusedJobId: top[0]?.id ?? null,
    },
    suggestedTitle: isFirstMessage ? text.slice(0, 48) : undefined,
  };
}
