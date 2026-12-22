import {
  evaluateCandidateEligibility,
  scoreCandidateRelevance,
} from "@/lib/discovery/eligibility";
import type {
  CandidateProfile,
  DiscoveredOpportunity,
  EligibilityAnalysisResult,
  IndiaCompatibilityStatus,
  QualificationCheckResult,
} from "@/types/kokomi";

const INDIA_LOCATION_KEYWORDS = [
  "india",
  "bengaluru",
  "bangalore",
  "hyderabad",
  "pune",
  "mumbai",
  "navi mumbai",
  "thane",
  "chennai",
  "delhi",
  "new delhi",
  "ncr",
  "noida",
  "greater noida",
  "gurugram",
  "gurgaon",
  "kolkata",
  "ahmedabad",
  "jaipur",
  "kochi",
  "cochin",
  "thiruvananthapuram",
  "trivandrum",
  "chandigarh",
  "mohali",
  "indore",
  "coimbatore",
  "bhubaneswar",
  "nagpur",
  "surat",
  "vadodara",
  "visakhapatnam",
  "mysuru",
  "mysore",
  "mangaluru",
  "bhopal",
  "lucknow",
  "patna",
  "pan india",
  "ind -",
  "- ind",
  ", ind",
];

const CITY_ALIASES: Record<string, string[]> = {
  bengaluru: ["bengaluru", "bangalore"],
  bangalore: ["bengaluru", "bangalore"],
  gurugram: ["gurugram", "gurgaon", "delhi", "ncr", "noida"],
  gurgaon: ["gurugram", "gurgaon", "delhi", "ncr", "noida"],
  delhi: ["delhi", "new delhi", "ncr", "noida", "gurugram", "gurgaon"],
  "new delhi": ["delhi", "new delhi", "ncr", "noida", "gurugram"],
  ncr: ["ncr", "delhi", "new delhi", "noida", "gurugram", "gurgaon"],
  noida: ["noida", "greater noida", "delhi", "ncr", "gurugram"],
  mumbai: ["mumbai", "navi mumbai", "thane"],
  "navi mumbai": ["mumbai", "navi mumbai"],
  kochi: ["kochi", "cochin"],
  cochin: ["kochi", "cochin"],
  thiruvananthapuram: ["thiruvananthapuram", "trivandrum"],
  trivandrum: ["thiruvananthapuram", "trivandrum"],
  mysuru: ["mysuru", "mysore"],
  mysore: ["mysuru", "mysore"],
};

const NON_INDIA_REGION_REGEX =
  /\b(united states|usa|u\.s\.a\.|u\.s\.|california|san francisco|new york|nyc|seattle|austin|boston|chicago|texas|atlanta|denver|washington,\s*dc|indianapolis|indiana|united kingdom|\buk\b|london|manchester|germany|berlin|munich|hamburg|france|paris|italy|milan|rome|spain|madrid|barcelona|portugal|lisbon|romania|bucharest|austria|vienna|belgium|brussels|denmark|copenhagen|norway|oslo|finland|helsinki|czech|prague|hungary|budapest|canada|toronto|vancouver|montreal|australia|sydney|melbourne|singapore|dubai|uae|tokyo|japan|seoul|korea|taiwan|amsterdam|netherlands|dublin|ireland|zurich|switzerland|stockholm|sweden|poland|warsaw|israel|tel aviv|brazil|mexico|sao paulo|north america|latam|emea only|europe only|uk only|us only|u\.s\. only|amer|south africa|new zealand)\b/i;

const EXPLICIT_REMOTE_RESTRICTION_REGEX =
  /\b(us only|u\.s\. only|united states only|north america only|americas only|eu only|europe only|emea only|uk only|canada only|australia only|authorized to work in the united states|us work authorization|must reside in the us|must be located in the united states|residents of the u\.s\.|citizen or permanent resident of the united states|must live in the uk|uk right to work|eu work permit)\b/i;

const EXPLICIT_INDIA_REMOTE_REGEX =
  /\b(remote\s*[-–(/|,:]?\s*india|india\s*[-–(/|,:]?\s*remote|remote in india|work from anywhere|anywhere in the world|worldwide|global remote|distributed worldwide|remote\s*\(global\)|remote\s*\(worldwide\)|remote\s*\(apac\)|open to applicants in india|applicants from india)\b/i;

const UNRELATED_ROLE_REGEX =
  /\b(account executive|sales engineer|sales development|pre[- ]?sales|solutions consultant|business development representative|\bbdr\b|\bsdr\b|talent acquisition|recruiter|recruiting coordinator|legal counsel|attorney|paralegal|accountant|payroll|controller|hr business partner|human resources|executive assistant|office manager|warehouse|delivery driver|customer success manager|financial analyst|marketing manager|growth marketer|medical|nurse)\b/i;

const TECH_ROLE_TITLE_REGEX =
  /\b(software|frontend|front-end|front end|full[- ]?stack|fullstack|react|next\.?js|typescript|javascript|node\.?js|backend|back-end|web developer|ui engineer|engineer|developer|sde|swe|graduate engineer|associate software|programmer|platform|systems|mobile|ios|android|cloud|devops|qa|test|data|ml|ai)\b/i;

function expandLocationTerms(rawLocation: string): string[] {
  const lower = rawLocation.trim().toLowerCase();
  if (!lower) return [];
  const base = [lower];
  for (const [key, aliases] of Object.entries(CITY_ALIASES)) {
    if (lower.includes(key)) {
      base.push(...aliases);
    }
  }
  return Array.from(new Set(base));
}

function isUsIndianaFalsePositive(locationLower: string): boolean {
  return /\bindiana\b|\bindianapolis\b|,\s*in\s*$/i.test(locationLower) && !locationLower.includes("india");
}

function matchesIndianLocation(locationText: string, descriptionText: string): boolean {
  const locLower = locationText.toLowerCase();
  if (!locLower || isUsIndianaFalsePositive(locLower)) return false;

  if (
    /\bindia\b/i.test(locLower) ||
    /\b(?:ind)\b/i.test(locLower) ||
    INDIA_LOCATION_KEYWORDS.some((kw) => locLower.includes(kw))
  ) {
    return true;
  }

  // Some multi-location portals write "Multiple Locations" + mention Bengaluru/Hyderabad/India office in intro
  if (
    /multiple locations|anywhere/i.test(locLower) &&
    /\b(bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurugram|india)\b/i.test(
      descriptionText.slice(0, 600)
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Enforces KOKOMI's strict India Location & Remote-India eligibility policy:
 * - Candidate's preferred Indian cities / India locations pass.
 * - International jobs pass ONLY when explicitly Remote AND explicitly open to India/Worldwide
 *   with no contradicting US/EU/UK residency restrictions.
 * - Generic "Remote" or non-India roles are excluded cleanly.
 */
export function evaluateIndiaLocationCompatibility(
  job: Pick<
    DiscoveredOpportunity,
    "title" | "location" | "workArrangement" | "description"
  >,
  profile: CandidateProfile
): {
  status: IndiaCompatibilityStatus;
  reason: string;
  matchesPreferredLocations: boolean;
} {
  const loc = job.location.trim();
  const locLower = loc.toLowerCase();
  const combined = `${job.title}\n${loc}\n${job.description}`;
  const isRemote =
    job.workArrangement === "Remote" || /\bremote\b/i.test(`${job.title} ${loc}`);

  const locationHasForeignCountry =
    NON_INDIA_REGION_REGEX.test(locLower) && !/\bindia\b/i.test(locLower);

  const hasNonIndiaRestriction =
    EXPLICIT_REMOTE_RESTRICTION_REGEX.test(combined) ||
    locationHasForeignCountry;

  const isIndiaSite = matchesIndianLocation(loc, job.description);
  const titleOrLocExplicitIndiaRemote =
    EXPLICIT_INDIA_REMOTE_REGEX.test(`${job.title}\n${loc}`) ||
    /^(?:anywhere|worldwide|global)$/i.test(locLower);
  const isExplicitIndiaRemote =
    isRemote &&
    !hasNonIndiaRestriction &&
    (isIndiaSite ||
      titleOrLocExplicitIndiaRemote ||
      (!locationHasForeignCountry && EXPLICIT_INDIA_REMOTE_REGEX.test(combined)));

  // Check candidate's confirmed Indian location preferences
  const preferredLocs = profile.jobPreferences.confirmed
    ? profile.jobPreferences.preferredLocations
        .map((l) => l.trim())
        .filter((l) => !/^remote$/i.test(l))
    : [];

  const preferredHasAnyIndia = preferredLocs.some((l) =>
    /^(india|pan india|anywhere in india|any indian city)$/i.test(l)
  );

  if (isExplicitIndiaRemote) {
    return {
      status: "remote_india_explicit",
      reason: isIndiaSite
        ? `Remote role explicitly listed for India (${loc}).`
        : "Explicitly remote and open to Worldwide / India applicants without US/EU-only restrictions.",
      matchesPreferredLocations: true,
    };
  }

  if (isIndiaSite && !hasNonIndiaRestriction) {
    if (preferredLocs.length === 0 || preferredHasAnyIndia) {
      return {
        status: "india_location",
        reason: `Located in India (${loc}).`,
        matchesPreferredLocations: true,
      };
    }

    const isBroadIndiaLocation =
      /^india$/i.test(locLower) ||
      /\b(multiple locations|pan india)\b/i.test(locLower);

    const matchedPref = preferredLocs.some((pref) =>
      expandLocationTerms(pref).some((alias) => locLower.includes(alias))
    );

    if (matchedPref || isBroadIndiaLocation) {
      return {
        status: "india_location",
        reason: `Matches your preferred Indian location (${loc}).`,
        matchesPreferredLocations: true,
      };
    }

    return {
      status: "india_location",
      reason: `Located in India (${loc}), which is outside your selected preferred cities (${preferredLocs.join(", ")}).`,
      matchesPreferredLocations: false,
    };
  }

  if (isRemote && !hasNonIndiaRestriction) {
    return {
      status: "remote_unspecified",
      reason: `Listed as Remote (${loc || "unspecified"}) without explicit Worldwide or India applicant eligibility.`,
      matchesPreferredLocations: false,
    };
  }

  return {
    status: "outside_india",
    reason: loc
      ? `Located or restricted outside India (${loc}).`
      : "Location missing and does not explicitly specify India or India-eligible remote work.",
    matchesPreferredLocations: false,
  };
}

/**
 * Evaluates all mandatory Product Direction checks for a discovered opportunity.
 * Returns qualified=true ONLY if every single requirement passes cleanly.
 */
export function evaluateOpportunityQualification(
  job: Omit<
    DiscoveredOpportunity,
    | "relevanceScore"
    | "relevanceReasons"
    | "matchedSkills"
    | "missingSkills"
    | "eligibility"
    | "indiaCompatibility"
    | "indiaEligibilityReason"
    | "qualificationPassed"
    | "exclusionReasons"
    | "companyTrust"
  >,
  profile: CandidateProfile,
  precomputed?: {
    relevance?: ReturnType<typeof scoreCandidateRelevance>;
    eligibility?: EligibilityAnalysisResult;
  }
): QualificationCheckResult {
  const exclusionReasons: string[] = [];
  const relevance = precomputed?.relevance ?? scoreCandidateRelevance(job, profile);
  const eligibility =
    precomputed?.eligibility ?? evaluateCandidateEligibility(job, profile);
  const indiaEval = evaluateIndiaLocationCompatibility(job, profile);

  // 1. Active & Open check
  if (!job.isActive) {
    exclusionReasons.push("Vacancy is closed or no longer active.");
  }
  if (job.expiresAt) {
    const exp = new Date(job.expiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
      exclusionReasons.push("Application deadline has expired.");
    }
  }
  if (job.destinationHttpStatus === 404 || job.destinationHttpStatus === 410) {
    exclusionReasons.push(
      `Destination re-verification returned HTTP ${job.destinationHttpStatus} (vacancy closed or removed).`
    );
  }

  // 2. Legitimacy & Verified Application Destination check
  if (job.verificationStatus === "SUSPICIOUS") {
    exclusionReasons.push(
      `Flagged SUSPICIOUS: ${job.fraudSignals[0] || job.verificationNotes}`
    );
  } else if (job.verificationStatus !== "VERIFIED") {
    exclusionReasons.push(
      "Unverified source (not yet confirmed on an official employer career page or authorized ATS)."
    );
  }

  if (
    !job.officialApplicationUrl ||
    !/^https?:\/\//i.test(job.officialApplicationUrl)
  ) {
    exclusionReasons.push("Missing a genuine working official application URL.");
  }

  // 3. Confirmed Candidate Profile Gate
  const confirmedSkills = profile.skills.filter((s) => s.confirmed);
  const confirmedTitles = profile.jobPreferences.confirmed
    ? profile.jobPreferences.preferredTitles
    : [];
  const hasConfirmedRoleSignal =
    confirmedSkills.length > 0 ||
    confirmedTitles.length > 0 ||
    (profile.personalConfirmed && Boolean(profile.headline.trim())) ||
    profile.experience.some((item) => item.confirmed && Boolean(item.jobTitle.trim()));

  if (!hasConfirmedRoleSignal) {
    exclusionReasons.push(
      "Confirm skills, a professional headline, or a role from your resume in Resume & Profile to enable personalized matching."
    );
  }

  // 4. India Location & Work-Mode Policy
  if (indiaEval.status === "outside_india") {
    exclusionReasons.push(indiaEval.reason);
  } else if (indiaEval.status === "remote_unspecified") {
    exclusionReasons.push(indiaEval.reason);
  } else if (!indiaEval.matchesPreferredLocations) {
    exclusionReasons.push(indiaEval.reason);
  }

  if (
    profile.jobPreferences.confirmed &&
    profile.jobPreferences.workModes.length > 0 &&
    job.workArrangement !== "Unspecified"
  ) {
    const allowedModes = profile.jobPreferences.workModes;
    if (
      !allowedModes.includes(
        job.workArrangement as "Remote" | "Hybrid" | "On-site"
      )
    ) {
      exclusionReasons.push(
        `Work arrangement (${job.workArrangement}) does not match your preferred work modes (${allowedModes.join(", ")}).`
      );
    }
  }

  // 5. Mandatory Eligibility Check (education, batch, years experience, backlogs)
  if (eligibility.verdict === "Not eligible") {
    exclusionReasons.push(
      ...eligibility.unmetCriteria.map((c) => `Eligibility mismatch: ${c}`)
    );
  } else if (
    profile.experienceConfirmed &&
    profile.yearsExperience === 0 &&
    /\b(senior|sr\.?|staff|principal|lead|manager|director|head of|vp|architect)\b/i.test(
      job.title
    ) &&
    !/\b(junior|new grad|graduate|entry|associate|fresher|intern)\b/i.test(
      job.title
    )
  ) {
    exclusionReasons.push(
      `Seniority mismatch: "${job.title}" targets senior/experienced engineers while your confirmed profile has 0 years experience.`
    );
  }

  // 6. Role & Skill Relevance Check
  const wantsTechRole =
    confirmedTitles.some((t) => TECH_ROLE_TITLE_REGEX.test(t)) ||
    TECH_ROLE_TITLE_REGEX.test(profile.headline) ||
    confirmedSkills.length > 0;

  const isExplicitlyTargetNonTech = confirmedTitles.some((t) =>
    job.title.toLowerCase().includes(t.toLowerCase())
  );

  let profileMatched = false;
  if (hasConfirmedRoleSignal) {
    if (
      wantsTechRole &&
      !isExplicitlyTargetNonTech &&
      UNRELATED_ROLE_REGEX.test(job.title)
    ) {
      exclusionReasons.push(
        `Irrelevant role function ("${job.title}") for your confirmed technical profile.`
      );
    } else {
      const hasSkillOrTitleMatch =
        relevance.matchedSkills.length > 0 ||
        relevance.reasons.some((r) => r.includes("Role family aligns")) ||
        (profile.yearsExperience === 0 &&
          profile.identifiesAsFresher === true &&
          job.isFresherDrive &&
          TECH_ROLE_TITLE_REGEX.test(job.title));

      if (!hasSkillOrTitleMatch) {
        exclusionReasons.push(
          "No confirmed skill match or target-role alignment with your Resume & Profile."
        );
      } else {
        profileMatched = true;
      }
    }
  }

  return {
    qualified: exclusionReasons.length === 0,
    exclusionReasons,
    indiaCompatibility: indiaEval.status,
    indiaReason: indiaEval.reason,
    profileMatched,
  };
}
