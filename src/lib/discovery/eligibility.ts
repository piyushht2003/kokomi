import { extractEligibilityMetadata } from "@/lib/discovery/extractors";
import type {
  CandidateProfile,
  DiscoveredOpportunity,
  EligibilityAnalysisResult,
  FresherRadarVisibilityState,
} from "@/types/kokomi";

/**
 * Enforces the Candidate-Based Fresher Hiring Radar Visibility Rules strictly:
 * 1. 0 years professional experience + identifiesAsFresher === true -> visible
 * 2. 1+ years professional experience (or identifiesAsFresher === false) -> hidden
 * 3. Missing / unconfirmed experience -> needs confirmation prompt
 * 4. Never infers experience from graduation year or internship duration.
 */
export function evaluateFresherRadarVisibility(
  profile: Pick<
    CandidateProfile,
    "yearsExperience" | "identifiesAsFresher" | "experienceConfirmed"
  >
): FresherRadarVisibilityState {
  if (
    !profile.experienceConfirmed ||
    profile.yearsExperience === null ||
    (profile.yearsExperience === 0 && profile.identifiesAsFresher === null)
  ) {
    return {
      visible: false,
      status: "needs_confirmation",
      reason:
        "Confirm your years of professional experience and whether you identify as a fresher to determine Fresher Hiring Radar visibility.",
    };
  }

  if (profile.yearsExperience === 0 && profile.identifiesAsFresher === true) {
    return {
      visible: true,
      status: "visible",
      reason:
        "Enabled for your confirmed profile (0 years professional experience, fresher/graduate seeker).",
    };
  }

  return {
    visible: false,
    status: "hidden_experienced",
    reason:
      profile.yearsExperience >= 1
        ? `Hidden because your confirmed profile has ${profile.yearsExperience}+ year${profile.yearsExperience === 1 ? "" : "s"} of professional experience. Entry-level roles remain available in general discovery when eligible.`
        : "Hidden because you opted out of fresher/graduate hiring drives.",
  };
}

function parseNumericGrade(raw: string): { value: number; scale: 10 | 100 } | null {
  if (!raw) return null;
  const pct = raw.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pct) return { value: Number(pct[1]), scale: 100 };

  const cgpa = raw.match(/(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?/);
  if (!cgpa) return null;
  const val = Number(cgpa[1]);
  const denom = cgpa[2] ? Number(cgpa[2]) : val <= 10 ? 10 : 100;
  if (Number.isNaN(val) || Number.isNaN(denom) || denom <= 0) return null;
  if (denom === 4) return { value: (val / 4) * 10, scale: 10 };
  if (denom <= 10) return { value: val, scale: 10 };
  return { value: val, scale: 100 };
}

function extractGradYear(raw: string): string | null {
  const matches = raw.match(/\b(20\d{2})\b/g);
  return matches ? matches[matches.length - 1] : null;
}

/**
 * Evaluates candidate eligibility against explicitly extracted listing criteria.
 * Never assumes eligibility when the official description omits requirements.
 */
export function evaluateCandidateEligibility(
  job: Pick<
    DiscoveredOpportunity,
    | "title"
    | "description"
    | "eligibleBatches"
    | "educationRequirements"
    | "minGradeRequirement"
    | "backlogPolicy"
    | "gapPolicy"
    | "agePolicy"
    | "minYearsExperience"
    | "maxYearsExperience"
    | "location"
    | "workArrangement"
    | "isFresherDrive"
  >,
  profile: CandidateProfile
): EligibilityAnalysisResult {
  const extractedFallback = extractEligibilityMetadata(job.title, job.description);
  const batches =
    job.eligibleBatches.length > 0
      ? job.eligibleBatches
      : extractedFallback.eligibleBatches;
  const minGrade = job.minGradeRequirement || extractedFallback.minGradeRequirement;
  const minExp = job.minYearsExperience ?? extractedFallback.minYearsExperience;
  const maxExp = job.maxYearsExperience ?? extractedFallback.maxYearsExperience;
  const eduReq = job.educationRequirements || extractedFallback.educationRequirements;

  const hasAnyStructuredCriteria =
    batches.length > 0 ||
    Boolean(minGrade) ||
    Boolean(eduReq) ||
    minExp !== null ||
    maxExp !== null ||
    Boolean(job.backlogPolicy) ||
    Boolean(job.gapPolicy) ||
    Boolean(job.agePolicy);

  if (!hasAnyStructuredCriteria) {
    return {
      verdict: "Eligibility information unavailable",
      reasons: [
        "The listing does not explicitly specify batch, CGPA, degree, or experience thresholds.",
      ],
      matchedCriteria: [],
      unmetCriteria: [],
      missingProfileData: [],
    };
  }

  const matchedCriteria: string[] = [];
  const unmetCriteria: string[] = [];
  const missingProfileData: string[] = [];
  const confirmedEdu = profile.education.filter((e) => e.confirmed);

  // 1. Experience requirement check (strictly from confirmed profile experience)
  if (minExp !== null || maxExp !== null) {
    if (!profile.experienceConfirmed || profile.yearsExperience === null) {
      missingProfileData.push(
        "Confirm your years of professional experience to verify experience eligibility."
      );
    } else {
      if (minExp !== null && profile.yearsExperience < minExp) {
        unmetCriteria.push(
          `Requires at least ${minExp} year(s) experience (profile has ${profile.yearsExperience}).`
        );
      } else if (maxExp !== null && profile.yearsExperience > maxExp) {
        unmetCriteria.push(
          `Restricted to ≤${maxExp} year(s) experience (profile has ${profile.yearsExperience}).`
        );
      } else {
        matchedCriteria.push(
          `Experience (${profile.yearsExperience} yr) satisfies requirement.`
        );
      }
    }
  }

  // 2. Graduation batch check
  if (batches.length > 0) {
    const candidateYears = confirmedEdu
      .map((e) => extractGradYear(e.graduationYear))
      .filter((y): y is string => Boolean(y));

    if (candidateYears.length === 0) {
      missingProfileData.push(
        `Eligible batches: ${batches.join(", ")}. Confirm your education graduation year to check.`
      );
    } else if (candidateYears.some((y) => batches.includes(y))) {
      matchedCriteria.push(
        `Graduation year (${candidateYears.join("/")}) matches eligible batch (${batches.join(", ")}).`
      );
    } else {
      unmetCriteria.push(
        `Requires ${batches.join("/")} batch; confirmed profile shows ${candidateYears.join("/")}.`
      );
    }
  }

  // 3. Minimum grade / CGPA check
  if (minGrade) {
    const requiredParsed = parseNumericGrade(minGrade);
    const candidateGrades = confirmedEdu
      .map((e) => parseNumericGrade(e.gradeOrCgpa))
      .filter((g): g is { value: number; scale: 10 | 100 } => Boolean(g));

    if (candidateGrades.length === 0) {
      missingProfileData.push(
        `Requires ${minGrade}; confirm your CGPA or percentage in Resume & Profile.`
      );
    } else if (requiredParsed) {
      const sameScale = candidateGrades.find((g) => g.scale === requiredParsed.scale);
      const comparable =
        sameScale ??
        (requiredParsed.scale === 10
          ? { value: candidateGrades[0].value / 10, scale: 10 as const }
          : { value: candidateGrades[0].value * 10, scale: 100 as const });

      if (comparable.value >= requiredParsed.value) {
        matchedCriteria.push(`Academic score meets ${minGrade} cutoff.`);
      } else {
        unmetCriteria.push(`Academic score falls below stated ${minGrade} cutoff.`);
      }
    }
  }

  // 4. Explicit unverified conditions (backlogs, gap, age)
  if (job.backlogPolicy) {
    missingProfileData.push(`Backlog condition stated: "${job.backlogPolicy}" (verify manually).`);
  }
  if (job.gapPolicy) {
    missingProfileData.push(`Education gap condition stated: "${job.gapPolicy}" (verify manually).`);
  }
  if (job.agePolicy) {
    missingProfileData.push(`Age condition stated: "${job.agePolicy}" (verify manually).`);
  }

  if (unmetCriteria.length > 0) {
    return {
      verdict: "Not eligible",
      reasons: [...unmetCriteria, ...matchedCriteria, ...missingProfileData],
      matchedCriteria,
      unmetCriteria,
      missingProfileData,
    };
  }

  if (matchedCriteria.length > 0 && missingProfileData.length === 0) {
    return {
      verdict: "Eligible",
      reasons: matchedCriteria,
      matchedCriteria,
      unmetCriteria,
      missingProfileData,
    };
  }

  return {
    verdict: "Potentially eligible",
    reasons: [...matchedCriteria, ...missingProfileData],
    matchedCriteria,
    unmetCriteria,
    missingProfileData,
  };
}

const TITLE_SYNONYM_GROUPS: string[][] = [
  ["frontend", "front-end", "react", "javascript", "ui engineer", "web developer"],
  ["full stack", "full-stack", "fullstack"],
  [
    "software engineer",
    "software developer",
    "software development engineer",
    "sde",
    "associate software engineer",
    "graduate engineer trainee",
    "swe",
  ],
];

/**
 * Computes candidate-based relevance score and reasons strictly from confirmed
 * profile skills, education, experience, and job preferences.
 */
export function scoreCandidateRelevance(
  job: Pick<
    DiscoveredOpportunity,
    | "title"
    | "requiredSkills"
    | "preferredSkills"
    | "location"
    | "workArrangement"
    | "employmentType"
    | "description"
  >,
  profile: CandidateProfile
): {
  score: number;
  reasons: string[];
  matchedSkills: string[];
  missingSkills: string[];
} {
  const confirmedSkills = profile.skills.filter((s) => s.confirmed);
  const confirmedSkillMap = new Map(
    confirmedSkills.map((s) => [s.name.trim().toLowerCase(), s])
  );

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of job.requiredSkills) {
    if (confirmedSkillMap.has(req.toLowerCase())) {
      matchedSkills.push(req);
    } else {
      missingSkills.push(req);
    }
  }
  for (const pref of job.preferredSkills) {
    if (
      confirmedSkillMap.has(pref.toLowerCase()) &&
      !matchedSkills.includes(pref)
    ) {
      matchedSkills.push(pref);
    }
  }

  const reasons: string[] = [];
  let score = 0;

  if (confirmedSkills.length === 0) {
    reasons.push("Confirm skills in Resume & Profile to compute skill match.");
  } else if (job.requiredSkills.length > 0) {
    const ratio =
      matchedSkills.filter((m) => job.requiredSkills.includes(m)).length /
      job.requiredSkills.length;
    score += Math.round(ratio * 55);
    if (matchedSkills.length > 0) {
      reasons.push(`Matches confirmed skills: ${matchedSkills.slice(0, 4).join(", ")}`);
    }
    if (missingSkills.length > 0) {
      reasons.push(`Missing listed skills: ${missingSkills.slice(0, 3).join(", ")}`);
    }
  } else {
    // Fallback keyword match in title/description for posts without structured skill tags
    const descLower = `${job.title} ${job.description}`.toLowerCase();
    for (const s of confirmedSkills) {
      if (descLower.includes(s.name.toLowerCase())) {
        matchedSkills.push(s.name);
      }
    }
    if (matchedSkills.length > 0) {
      score += Math.min(45, matchedSkills.length * 15);
      reasons.push(`Keywords match confirmed skills: ${matchedSkills.slice(0, 4).join(", ")}`);
    }
  }

  // Title-family matching (does not reject valid adjacent titles!)
  const titleLower = job.title.toLowerCase();
  const preferredTitles = profile.jobPreferences.confirmed
    ? profile.jobPreferences.preferredTitles
    : [];
  const headlineAndTargets = [
    ...preferredTitles,
    profile.personalConfirmed ? profile.headline : "",
    ...profile.experience
      .filter((item) => item.confirmed)
      .map((item) => item.jobTitle),
  ]
    .filter(Boolean)
    .map((t) => t.toLowerCase());

  let titleMatched = false;
  for (const prefTitle of headlineAndTargets) {
    if (titleLower.includes(prefTitle) || prefTitle.includes(titleLower)) {
      titleMatched = true;
      break;
    }
    for (const group of TITLE_SYNONYM_GROUPS) {
      if (
        group.some((kw) => prefTitle.includes(kw)) &&
        group.some((kw) => titleLower.includes(kw))
      ) {
        titleMatched = true;
        break;
      }
    }
  }

  if (titleMatched) {
    score += 25;
    reasons.push("Role family aligns with your confirmed target title.");
  }

  // Work mode & location preference match
  if (profile.jobPreferences.confirmed && (matchedSkills.length > 0 || titleMatched)) {
    if (
      profile.jobPreferences.workModes.length > 0 &&
      job.workArrangement !== "Unspecified" &&
      profile.jobPreferences.workModes.includes(
        job.workArrangement as "Remote" | "Hybrid" | "On-site"
      )
    ) {
      score += 10;
      reasons.push(`Matches preferred ${job.workArrangement} arrangement.`);
    }

    const locLower = job.location.toLowerCase();
    if (
      profile.jobPreferences.preferredLocations.some((l) =>
        locLower.includes(l.toLowerCase())
      )
    ) {
      score += 10;
      reasons.push("Matches preferred location.");
    }
  }

  return {
    score:
      confirmedSkills.length === 0 && headlineAndTargets.length === 0
        ? 0
        : Math.max(0, Math.min(100, score)),
    reasons,
    matchedSkills,
    missingSkills,
  };
}
