function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

export function stripHtmlToText(html: string): string {
  if (!html) return "";
  return decodeHtmlEntities(decodeHtmlEntities(html))
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/(p|div|h[1-6]|li|tr|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|pvt|private|technologies|solutions|systems)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeJobTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Python",
  "Java",
  "C++",
  "Go",
  "Rust",
  "SQL",
  "React",
  "Next.js",
  "Node.js",
  "Express.js",
  "Tailwind CSS",
  "FastAPI",
  "Django",
  "Spring Boot",
  "Angular",
  "Vue.js",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "SQLite",
  "Redis",
  "GraphQL",
  "Prisma",
  "Docker",
  "Kubernetes",
  "AWS",
  "Playwright",
  "Git",
];

export function detectSkillsFromText(text: string): {
  required: string[];
  preferred: string[];
} {
  if (!text) return { required: [], preferred: [] };
  const lower = text.toLowerCase();
  const prefStart = lower.search(
    /\b(preferred|nice to have|bonus|good to have|plus)\b/
  );
  const reqSection = prefStart > 0 ? text.slice(0, prefStart) : text;
  const prefSection = prefStart > 0 ? text.slice(prefStart) : "";

  const required: string[] = [];
  const preferred: string[] = [];

  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex =
      skill === "C++"
        ? /(?:^|[\s,/|])c\+\+(?=$|[\s,/|])/i
        : new RegExp(`\\b${escaped}\\b`, "i");

    if (regex.test(reqSection)) {
      required.push(skill);
    } else if (prefSection && regex.test(prefSection)) {
      preferred.push(skill);
    }
  }

  return { required, preferred };
}

export function detectWorkArrangement(
  location: string,
  text: string
): "Remote" | "Hybrid" | "On-site" | "Unspecified" {
  const combined = `${location} ${text.slice(0, 1500)}`.toLowerCase();
  if (/\bremote\b|\bwork from home\b|\bwfh\b/.test(combined)) {
    return /\bhybrid\b/.test(combined) ? "Hybrid" : "Remote";
  }
  if (/\bhybrid\b/.test(combined)) return "Hybrid";
  if (/\bon-?site\b|\bin-office\b|\boffline\b/.test(combined)) return "On-site";
  return "Unspecified";
}

const FRESHER_CAMPAIGN_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\btcs\s*nqt\b/i, label: "TCS NQT" },
  { pattern: /\btcs\s*(?:ninja|digital|prime)\b/i, label: "TCS Ninja / Digital / Prime" },
  { pattern: /\baccenture\b.*\b(?:ase|graduate|fresher)\b/i, label: "Accenture Graduate / ASE" },
  { pattern: /\binfosys\b.*\b(?:specialist\s+programmer|off-?campus|fresher|sp|dse)\b/i, label: "Infosys Off-Campus / Specialist Programmer" },
  { pattern: /\bwipro\b.*\b(?:elite|turbo|nlth|fresher)\b/i, label: "Wipro Elite / Turbo" },
  { pattern: /\bcognizant\b.*\bgenc\b/i, label: "Cognizant GenC" },
  { pattern: /\bcapgemini\b.*\bexceller\b/i, label: "Capgemini Exceller" },
  { pattern: /\bgraduate\s+engineer\s+trainee\b|\bget\b/i, label: "Graduate Engineer Trainee" },
  { pattern: /\bassociate\s+software\s+engineer\b/i, label: "Associate Software Engineer" },
  { pattern: /\bsoftware\s+engineer\s*(?:i|1|university|new\s*grad|early\s*career)\b/i, label: "Software Engineer I / Early Career" },
  { pattern: /\boff-?campus\s+(?:drive|hiring|recruitment)\b/i, label: "Off-Campus Drive" },
  { pattern: /\bcampus\s+(?:hiring|recruitment|drive)\b/i, label: "Campus Hiring" },
  { pattern: /\b(?:2025|2026|2027)\s*batch\b/i, label: "Graduate Batch Hiring" },
  { pattern: /\b(?:hiring\s+freshers|freshers?\s+recruitment|entry[- ]level|new\s+grad(?:uate)?|graduate\s+program(?:me)?s?)\b/i, label: "Entry-Level / Graduate Hiring" },
];

export function detectFresherCampaign(
  title: string,
  company: string,
  description: string
): { isFresherDrive: boolean; campaignName: string } {
  const combined = `${company} ${title} ${description.slice(0, 2500)}`;

  for (const item of FRESHER_CAMPAIGN_PATTERNS) {
    if (item.pattern.test(combined)) {
      return { isFresherDrive: true, campaignName: item.label };
    }
  }

  // Also detect explicit 0-1 or 0-2 years range or "0+ years" in title/description
  if (
    /\b0\s*[-–to]+\s*[12]\s*years?\b|\bfreshers?\b|\buniversity\s+grad/i.test(
      combined
    )
  ) {
    return { isFresherDrive: true, campaignName: "Entry-Level / Fresher" };
  }

  return { isFresherDrive: false, campaignName: "" };
}

export interface ExtractedEligibility {
  eligibleBatches: string[];
  educationRequirements: string;
  minGradeRequirement: string;
  backlogPolicy: string;
  gapPolicy: string;
  agePolicy: string;
  experienceRequirements: string;
  minYearsExperience: number | null;
  maxYearsExperience: number | null;
  registrationWindow: string;
  otherConditions: string;
}

export function extractEligibilityMetadata(
  title: string,
  description: string
): ExtractedEligibility {
  const text = `${title}\n${description}`;

  // Graduation batches (only when tied to batch/grad/passout/class context)
  const batchMatches = new Set<string>();
  const batchContextRegex =
    /(?:batch(?:es)?(?:\s+of)?|graduat(?:ing|ion)(?:\s+(?:in|year))?|pass\s*out|class\s+of)\s*[:\-]?\s*((?:202[3-8](?:\s*[,/&and\s]+\s*202[3-8])*))/gi;
  let m: RegExpExecArray | null;
  while ((m = batchContextRegex.exec(text)) !== null) {
    const years = m[1].match(/202[3-8]/g) ?? [];
    years.forEach((y) => batchMatches.add(y));
  }
  const inlineBatchRegex =
    /\b((?:202[3-8](?:\s*[,/&and\s-]+\s*202[3-8])*))\s*(?:batch(?:es)?|graduates?|passouts?)\b/gi;
  while ((m = inlineBatchRegex.exec(text)) !== null) {
    const years = m[1].match(/202[3-8]/g) ?? [];
    years.forEach((y) => batchMatches.add(y));
  }

  // Degree requirements (require strict word boundaries and dot in B.E / M.E to avoid matching "be"/"me")
  const degreeMatch = text.match(
    /\b(?:B\.E\.?|B\.?Tech|M\.E\.?|M\.?Tech|MCA|M\.?Sc|B\.?Sc|BCA|Bachelor(?:'s)?(?:\s+degree)?|Master(?:'s)?(?:\s+degree)?)\b(?:[^.\n]{0,80}(?:Computer\s+Science|IT|Engineering|Software|related\s+field))?/i
  );

  // CGPA / percentage
  const gradeMatch = text.match(
    /(?:minimum|min\.?|at\s+least|aggregate)?\s*(?:[5-9]\d(?:\.\d+)?%|[5-9](?:\.\d+)?\s*(?:\/\s*10|CGPA|GPA))/i
  );

  // Backlogs
  const backlogMatch = text.match(
    /(?:no\s+active\s+backlogs?|0\s+backlogs?|zero\s+backlogs?|up\s+to\s+\d+\s+backlogs?|no\s+standing\s+arrears?)[^.\n]*/i
  );

  // Education gap
  const gapMatch = text.match(
    /(?:education(?:al)?\s+gap|academic\s+gap|gap\s+in\s+education)[^.\n]*/i
  );

  // Age restriction
  const ageMatch = text.match(
    /(?:age\s*(?:limit|criteria|restriction)?\s*[:\-]?\s*[^.\n]*\d{2}\s*(?:years|yrs)[^.\n]*)/i
  );

  // Registration dates
  const regMatch = text.match(
    /(?:registration|last\s+date\s+to\s+apply|apply\s+(?:before|by)|deadline)\s*[:\-]?\s*([^.\n]{4,60})/i
  );

  // Experience years
  let minYearsExperience: number | null = null;
  let maxYearsExperience: number | null = null;
  let experienceRequirements = "";

  const rangeMatch = text.match(
    /\b(\d{1,2})\s*[-–to]+\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)(?:\s+of\s+(?:experience|work))?/i
  );
  const plusMatch = text.match(
    /\b(\d{1,2})\s*\+\s*(?:years?|yrs?)(?:\s+of\s+(?:experience|work))?/i
  );
  if (rangeMatch) {
    minYearsExperience = Number(rangeMatch[1]);
    maxYearsExperience = Number(rangeMatch[2]);
    experienceRequirements = rangeMatch[0].trim();
  } else if (plusMatch) {
    minYearsExperience = Number(plusMatch[1]);
    experienceRequirements = plusMatch[0].trim();
  } else if (/\bfreshers?\b|\bno\s+prior\s+experience\b|\b0\s+years/i.test(text)) {
    minYearsExperience = 0;
    maxYearsExperience = 1;
    experienceRequirements = "0–1 years / Fresher";
  }

  return {
    eligibleBatches: Array.from(batchMatches).sort(),
    educationRequirements: degreeMatch ? degreeMatch[0].trim() : "",
    minGradeRequirement: gradeMatch ? gradeMatch[0].trim() : "",
    backlogPolicy: backlogMatch ? backlogMatch[0].trim() : "",
    gapPolicy: gapMatch ? gapMatch[0].trim() : "",
    agePolicy: ageMatch ? ageMatch[0].trim() : "",
    experienceRequirements,
    minYearsExperience,
    maxYearsExperience,
    registrationWindow: regMatch ? regMatch[1].trim() : "",
    otherConditions: "",
  };
}

export function extractSalaryFromText(text: string): string {
  const match = text.match(
    /(?:₹|INR|Rs\.?|USD|\$|EUR|€|£)\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|LPA|lpa|M))?(?:\s*[-–to]+\s*(?:₹|INR|Rs\.?|USD|\$|EUR|€|£)?\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|LPA|lpa|M))?)?(?:\s*(?:per\s+annum|\/\s*yr|\/\s*year|LPA|annum))?/
  );
  return match ? match[0].trim() : "";
}

export function inferJobCategory(title: string, isFresherDrive: boolean): string {
  if (isFresherDrive) return "fresher_drive";
  const t = title.toLowerCase();
  if (/frontend|front-end|react|ui engineer/.test(t)) return "frontend";
  if (/full[- ]?stack/.test(t)) return "fullstack";
  if (/graduate|trainee|intern|entry|junior|associate/.test(t)) return "graduate";
  if (/software|engineer|developer|backend|platform|systems/.test(t)) return "engineering";
  return "other";
}
