import { z } from "zod";
import type { ParserProvider, SkillCategory } from "@/types/kokomi";

export const ParsedSkillSchema = z.object({
  name: z.string().min(1),
  category: z.enum([
    "programming_language",
    "framework",
    "library",
    "database",
    "developer_tool",
    "other",
  ]),
});

export const ParsedEducationSchema = z.object({
  institution: z.string().default(""),
  degree: z.string().default(""),
  graduationYear: z.string().default(""),
  gradeOrCgpa: z.string().default(""),
});

export const ParsedExperienceSchema = z.object({
  company: z.string().default(""),
  jobTitle: z.string().default(""),
  employmentType: z.string().default(""),
  duration: z.string().default(""),
  responsibilities: z.array(z.string()).default([]),
});

export const ParsedProjectSchema = z.object({
  name: z.string().default(""),
  description: z.string().default(""),
  technologies: z.array(z.string()).default([]),
  githubUrl: z.string().default(""),
  liveUrl: z.string().default(""),
});

export const ParsedResumeSchema = z.object({
  personal: z.object({
    fullName: z.string().default(""),
    headline: z.string().default(""),
    email: z.string().default(""),
    phone: z.string().default(""),
    currentLocation: z.string().default(""),
    portfolioUrl: z.string().default(""),
    githubUrl: z.string().default(""),
    linkedinUrl: z.string().default(""),
    summary: z.string().default(""),
  }),
  education: z.array(ParsedEducationSchema).default([]),
  experience: z.array(ParsedExperienceSchema).default([]),
  skills: z.array(ParsedSkillSchema).default([]),
  projects: z.array(ParsedProjectSchema).default([]),
});

export type ParsedResumeData = z.infer<typeof ParsedResumeSchema>;

export interface ResumeParseOutcome {
  data: ParsedResumeData;
  parserProvider: ParserProvider;
  aiConfigured: boolean;
  warnings: string[];
}

export function getAiConfigurationStatus(): {
  aiConfigured: boolean;
  configuredProvider: ParserProvider;
} {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { aiConfigured: true, configuredProvider: "gemini" };
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return { aiConfigured: true, configuredProvider: "openai" };
  }
  return { aiConfigured: false, configuredProvider: "heuristic-local" };
}

const SYSTEM_PROMPT = `You are a strict, accurate resume parser for KOKOMI.
Extract ONLY facts explicitly present in the resume text and hyperlink list.
Rules:
1. Never invent skills, companies, job titles, degrees, GPAs, URLs, or dates.
2. Leave missing strings as "" and missing lists as [].
3. Categorize skills strictly into: "programming_language", "framework", "library", "database", "developer_tool", or "other".
4. Do NOT output skill proficiency levels.
5. Return valid JSON matching this exact shape:
{
  "personal": {
    "fullName": string,
    "headline": string,
    "email": string,
    "phone": string,
    "currentLocation": string,
    "portfolioUrl": string,
    "githubUrl": string,
    "linkedinUrl": string,
    "summary": string
  },
  "education": [{ "institution": string, "degree": string, "graduationYear": string, "gradeOrCgpa": string }],
  "experience": [{ "company": string, "jobTitle": string, "employmentType": string, "duration": string, "responsibilities": string[] }],
  "skills": [{ "name": string, "category": "programming_language" | "framework" | "library" | "database" | "developer_tool" | "other" }],
  "projects": [{ "name": string, "description": string, "technologies": string[], "githubUrl": string, "liveUrl": string }]
}`;

async function parseWithGemini(
  text: string,
  links: string[],
  apiKey: string
): Promise<ParsedResumeData> {
  const userContent = `Resume text:\n${text.slice(0, 28000)}\n\nExtracted hyperlink annotations:\n${links.join("\n")}`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userContent }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini API returned status ${response.status}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }
  return ParsedResumeSchema.parse(JSON.parse(rawText));
}

async function parseWithOpenAI(
  text: string,
  links: string[],
  apiKey: string
): Promise<ParsedResumeData> {
  const userContent = `Resume text:\n${text.slice(0, 28000)}\n\nExtracted hyperlink annotations:\n${links.join("\n")}`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API returned status ${response.status}`);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = json.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error("OpenAI returned an empty response.");
  }
  return ParsedResumeSchema.parse(JSON.parse(rawText));
}

// Curated skill taxonomy used ONLY to match explicit occurrences in resume text
const SKILL_DICTIONARY: Array<{
  label: string;
  patterns: RegExp[];
  category: SkillCategory;
}> = [
  // Programming languages
  { label: "TypeScript", patterns: [/\btypescript\b/i], category: "programming_language" },
  { label: "JavaScript", patterns: [/\bjavascript\b/i, /\bjs\b/i], category: "programming_language" },
  { label: "Python", patterns: [/\bpython\b/i], category: "programming_language" },
  { label: "Java", patterns: [/\bjava\b(?!script)/i], category: "programming_language" },
  { label: "C++", patterns: [/(?:^|[\s,/|])c\+\+(?=$|[\s,/|])/i], category: "programming_language" },
  { label: "C#", patterns: [/(?:^|[\s,/|])c#(?=$|[\s,/|])/i], category: "programming_language" },
  { label: "Go", patterns: [/\bgolang\b/i, /\bgo\s+(?:programming|language|backend|services)\b/i], category: "programming_language" },
  { label: "Rust", patterns: [/\brust\b/i], category: "programming_language" },
  { label: "SQL", patterns: [/\bsql\b/i], category: "programming_language" },
  { label: "HTML/CSS", patterns: [/\bhtml5?\b/i, /\bcss3?\b/i], category: "programming_language" },
  // Frameworks
  { label: "Next.js", patterns: [/\bnext\.?js\b/i], category: "framework" },
  { label: "React", patterns: [/\breact(?:\.?js)?\b/i], category: "framework" },
  { label: "Node.js", patterns: [/\bnode\.?js\b/i], category: "framework" },
  { label: "Express.js", patterns: [/\bexpress(?:\.?js)?\b/i], category: "framework" },
  { label: "Bootstrap", patterns: [/\bbootstrap\b/i], category: "framework" },
  { label: "Auth.js", patterns: [/\bauth\.?js\b/i, /\bnextauth\b/i], category: "framework" },
  { label: "Socket.io", patterns: [/\bsocket\.?io\b/i], category: "library" },
  { label: "WebRTC", patterns: [/\bwebrtc\b/i], category: "library" },
  { label: "WebSockets", patterns: [/\bwebsockets?\b/i], category: "library" },
  { label: "LiveKit", patterns: [/\blivekit\b/i], category: "library" },
  { label: "Clerk", patterns: [/\bclerk\b/i], category: "developer_tool" },
  { label: "Stripe", patterns: [/\bstripe\b/i], category: "developer_tool" },
  { label: "Cloudinary", patterns: [/\bcloudinary\b/i], category: "developer_tool" },
  { label: "Postman", patterns: [/\bpostman\b/i], category: "developer_tool" },
  { label: "FastAPI", patterns: [/\bfastapi\b/i], category: "framework" },
  { label: "Django", patterns: [/\bdjango\b/i], category: "framework" },
  { label: "Flask", patterns: [/\bflask\b/i], category: "framework" },
  { label: "Spring Boot", patterns: [/\bspring\s*boot\b/i], category: "framework" },
  { label: "Angular", patterns: [/\bangular\b/i], category: "framework" },
  { label: "Vue.js", patterns: [/\bvue(?:\.?js)?\b/i], category: "framework" },
  { label: "Tailwind CSS", patterns: [/\btailwind(?:\s*css)?\b/i], category: "framework" },
  // Libraries
  { label: "Redux", patterns: [/\bredux\b/i], category: "library" },
  { label: "Zustand", patterns: [/\bzustand\b/i], category: "library" },
  { label: "React Query", patterns: [/\breact\s*query\b/i, /\btanstack\s*query\b/i], category: "library" },
  { label: "Prisma", patterns: [/\bprisma\b/i], category: "library" },
  { label: "Mongoose", patterns: [/\bmongoose\b/i], category: "library" },
  { label: "Zod", patterns: [/\bzod\b/i], category: "library" },
  { label: "GraphQL", patterns: [/\bgraphql\b/i], category: "library" },
  { label: "GSAP", patterns: [/\bgsap\b/i], category: "library" },
  { label: "Pandas", patterns: [/\bpandas\b/i], category: "library" },
  { label: "NumPy", patterns: [/\bnumpy\b/i], category: "library" },
  { label: "PyTorch", patterns: [/\bpytorch\b/i], category: "library" },
  // Databases
  { label: "PostgreSQL", patterns: [/\bpostgres(?:ql)?\b/i], category: "database" },
  { label: "MySQL", patterns: [/\bmysql\b/i], category: "database" },
  { label: "MongoDB", patterns: [/\bmongodb\b/i], category: "database" },
  { label: "SQLite", patterns: [/\bsqlite\b/i], category: "database" },
  { label: "Redis", patterns: [/\bredis\b/i], category: "database" },
  { label: "Supabase", patterns: [/\bsupabase\b/i], category: "database" },
  { label: "Firebase", patterns: [/\bfirebase\b/i], category: "database" },
  // Developer tools
  { label: "Git", patterns: [/\bgit\b(?!hub|lab)/i], category: "developer_tool" },
  { label: "GitHub", patterns: [/\bgithub\b/i], category: "developer_tool" },
  { label: "Docker", patterns: [/\bdocker\b/i], category: "developer_tool" },
  { label: "Kubernetes", patterns: [/\bkubernetes\b/i, /\bk8s\b/i], category: "developer_tool" },
  { label: "AWS", patterns: [/\baws\b/i, /\bamazon\s+web\s+services\b/i], category: "developer_tool" },
  { label: "Vercel", patterns: [/\bvercel\b/i], category: "developer_tool" },
  { label: "Playwright", patterns: [/\bplaywright\b/i], category: "developer_tool" },
  { label: "Jest", patterns: [/\bjest\b/i], category: "developer_tool" },
  { label: "Vitest", patterns: [/\bvitest\b/i], category: "developer_tool" },
  { label: "Figma", patterns: [/\bfigma\b/i], category: "developer_tool" },
  { label: "Linux", patterns: [/\blinux\b/i], category: "developer_tool" },
  { label: "CI/CD", patterns: [/\bci\/cd\b/i, /\bgithub\s+actions\b/i], category: "developer_tool" },
];

const SECTION_REGEX =
  /^(?:summary|profile|objective|about|education|academic|experience|work\s+experience|professional\s+experience|employment|internships?|skills|technical\s+skills|core\s+competencies|projects?|personal\s+projects?|selected\s+projects?|problem\s+solving|coding\s+profiles?|certifications?|achievements?|awards?|honors?|coursework|publications?|languages)\s*:?$/i;

function classifySection(heading: string): string {
  const lower = heading.toLowerCase();
  if (/summary|profile|objective|about/.test(lower)) return "summary";
  if (/education|academic/.test(lower)) return "education";
  if (/experience|employment|internship/.test(lower)) return "experience";
  if (/skill|competenc/.test(lower)) return "skills";
  if (/project/.test(lower)) return "projects";
  return "other";
}

function splitResumeSections(lines: string[]) {
  const headerLines: string[] = [];
  const sections: Record<string, string[]> = {
    summary: [],
    education: [],
    experience: [],
    skills: [],
    projects: [],
    other: [],
  };

  let currentSection: string | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const cleanedHeading = line.replace(/[:\-–—]+$/, "").trim();
    if (
      cleanedHeading.length <= 35 &&
      SECTION_REGEX.test(cleanedHeading)
    ) {
      currentSection = classifySection(cleanedHeading);
      continue;
    }

    if (!currentSection) {
      headerLines.push(line);
    } else {
      sections[currentSection].push(line);
    }
  }

  return { headerLines, sections };
}

function extractEducationFromLines(lines: string[]) {
  if (lines.length === 0) return [];
  const entries: Array<{
    institution: string;
    degree: string;
    graduationYear: string;
    gradeOrCgpa: string;
  }> = [];

  const degreePattern =
    /\b(?:B\.?Tech|B\.E\.?|B\.S\.?|B\.A\.?|M\.?Tech|M\.E\.?|M\.S\.?|M\.C\.A\.?|M\.B\.A\.?|Ph\.?D\.?|Bachelor(?:'s)?(?:\s+(?:of|in)\s+[^|•\n]+)?|Master(?:'s)?(?:\s+(?:of|in)\s+[^|•\n]+)?|Associate|Diploma)\b[^|•\n]*/i;
  const gradePattern =
    /(?:CGPA|GPA|Grade|Percentage)\s*:?\s*([0-9]+(?:\.[0-9]+)?(?:\s*\/\s*[0-9]+(?:\.[0-9]+)?)?%?)|([0-9]{2}(?:\.[0-9]+)?%)/i;
  const monthYearRange =
    /(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}(?:\s*[-–—to]+\s*(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:(?:19|20)\d{2}|Present|Expected))?/i;

  let current: {
    institution: string;
    degree: string;
    graduationYear: string;
    gradeOrCgpa: string;
  } | null = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/^[•\-*▪▸]\s*/, "").trim();
    const hasInstitutionCue =
      /\b(?:University|Institute|College|School|Academy|IIT|NIT|IIIT|MIT)\b/i.test(
        line
      );
    const yearMatch = line.match(monthYearRange);
    const lineWithoutYear = line
      .replace(monthYearRange, "")
      .replace(gradePattern, "")
      .trim();
    const degreeMatch = lineWithoutYear.match(degreePattern);
    const gradeMatch = line.match(gradePattern);

    if (hasInstitutionCue || (!current && degreeMatch)) {
      if (current && (current.institution || current.degree)) {
        entries.push(current);
      }
      current = {
        institution: hasInstitutionCue
          ? lineWithoutYear.split(/[|•]/)[0].trim()
          : "",
        degree: degreeMatch ? degreeMatch[0].replace(/[-–—,\s]+$/, "").trim() : "",
        graduationYear: yearMatch ? yearMatch[0].trim() : "",
        gradeOrCgpa: gradeMatch ? (gradeMatch[1] || gradeMatch[2] || "").trim() : "",
      };
      continue;
    }

    if (current) {
      if (degreeMatch && !current.degree) {
        current.degree = degreeMatch[0].replace(/[-–—,\s]+$/, "").trim();
      }
      if (yearMatch && !current.graduationYear) {
        current.graduationYear = yearMatch[0].trim();
      }
      if (gradeMatch && !current.gradeOrCgpa) {
        current.gradeOrCgpa = (gradeMatch[1] || gradeMatch[2] || "").trim();
      }
    }
  }

  if (current && (current.institution || current.degree)) {
    entries.push(current);
  }

  return entries;
}

function extractExperienceFromLines(lines: string[]) {
  if (lines.length === 0) return [];
  const entries: Array<{
    company: string;
    jobTitle: string;
    employmentType: string;
    duration: string;
    responsibilities: string[];
  }> = [];

  const durationRegex =
    /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current)/i;
  const empTypeRegex = /\b(Full-time|Part-time|Internship|Intern|Contract|Freelance)\b/i;

  let current: {
    company: string;
    jobTitle: string;
    employmentType: string;
    duration: string;
    responsibilities: string[];
  } | null = null;

  for (const line of lines) {
    const isBullet = /^[•\-*▪▸]/.test(line);
    const durMatch = line.match(durationRegex);
    const empMatch = line.match(empTypeRegex);

    if (!isBullet && durMatch) {
      const cleanedRole = line
        .replace(durationRegex, "")
        .replace(/^\s*[|·\-–—]+\s*|\s*[|·\-–—]+\s*$/g, "")
        .trim();
      const inferredEmp =
        empMatch?.[1] && /^intern/i.test(empMatch[1])
          ? "Internship"
          : empMatch?.[1] || "";

      // Pair 2-line LaTeX entry (Line 1 was Company+Location, Line 2 has Role+Date)
      if (
        current &&
        !current.duration &&
        !current.company &&
        current.responsibilities.length === 0 &&
        current.jobTitle
      ) {
        current.company = current.jobTitle;
        current.jobTitle = cleanedRole.split(/\s*[|@]\s*/)[0]?.trim() || cleanedRole;
        current.duration = durMatch[0].trim();
        current.employmentType = current.employmentType || inferredEmp;
        continue;
      }

      if (current && (current.company || current.jobTitle)) {
        entries.push(current);
      }

      const parts = cleanedRole
        .split(/\s*[|@–—]\s*|\s+at\s+/i)
        .filter(Boolean);
      current = {
        jobTitle: parts[0] ?? cleanedRole,
        company: parts[1] ?? "",
        employmentType: inferredEmp,
        duration: durMatch[0].trim(),
        responsibilities: [],
      };
      continue;
    }

    if (!isBullet && !current && line.length < 100) {
      current = {
        jobTitle: line.trim(),
        company: "",
        employmentType: "",
        duration: "",
        responsibilities: [],
      };
      continue;
    }

    if (current) {
      if (isBullet) {
        const bulletText = line.replace(/^[•\-*▪▸]\s*/, "").trim();
        if (bulletText) current.responsibilities.push(bulletText);
      } else if (current.responsibilities.length > 0) {
        // Continuation of previous wrapped bullet sentence
        const lastIdx = current.responsibilities.length - 1;
        current.responsibilities[lastIdx] = `${current.responsibilities[lastIdx]} ${line}`.trim();
      } else if (!current.company && line.length < 70) {
        current.company = line.replace(/[|·]+$/, "").trim();
      } else if (line.length > 20) {
        current.responsibilities.push(line);
      }
    }
  }

  if (current && (current.company || current.jobTitle)) {
    entries.push(current);
  }

  return entries;
}

function cleanGlyphTokens(raw: string): string {
  return raw
    .replace(/[\u0080\u009f\u00a7\u00ef\u00f0\u0192\u2020\u2021]+/g, " ")
    .replace(/\s*\|\s*(?:2\s*§?|\d\s*)$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractProjectsFromLines(lines: string[], links: string[]) {
  if (lines.length === 0) return [];
  const entries: Array<{
    name: string;
    description: string;
    technologies: string[];
    githubUrl: string;
    liveUrl: string;
  }> = [];

  let current: {
    name: string;
    description: string;
    technologies: string[];
    githubUrl: string;
    liveUrl: string;
  } | null = null;

  for (const rawLine of lines) {
    const isBullet = /^[•\-*▪▸]/.test(rawLine);
    const urlsInLine = rawLine.match(/https?:\/\/[^\s)]+/gi) ?? [];
    const ghUrl = urlsInLine.find((u) => /github\.com/i.test(u)) ?? "";
    const otherUrl = urlsInLine.find((u) => !/github\.com/i.test(u)) ?? "";

    if (!isBullet && (rawLine.includes("|") || !current)) {
      const looksLikeHeading =
        !current ||
        rawLine.includes("|") ||
        /github\.com/i.test(rawLine) ||
        (!/[.!?]$/.test(rawLine) && rawLine.length < 65);

      if (looksLikeHeading) {
        if (current && current.name) {
          entries.push(current);
        }
        const withoutUrls = cleanGlyphTokens(
          rawLine.replace(/https?:\/\/[^\s)]+/gi, "")
        );
        const [rawName, ...rest] = withoutUrls.split(/\s*\|\s*/);
        const techList = rest
          .join(", ")
          .split(/[,/]/)
          .map((t) => cleanGlyphTokens(t))
          .filter(
            (t) =>
              t.length >= 2 &&
              t.length <= 32 &&
              !/^(github|live|demo|\d+|§)$/i.test(t)
          );

        current = {
          name: rawName.replace(/[—–:-]+$/, "").trim(),
          description: "",
          technologies: techList,
          githubUrl: ghUrl,
          liveUrl: otherUrl,
        };
        continue;
      }
    }

    if (current) {
      const cleaned = cleanGlyphTokens(
        rawLine
          .replace(/^[•\-*▪▸]\s*/, "")
          .replace(/https?:\/\/[^\s)]+/gi, "")
      );
      if (ghUrl && !current.githubUrl) current.githubUrl = ghUrl;
      if (otherUrl && !current.liveUrl) current.liveUrl = otherUrl;
      if (/^(?:tech|stack|technologies)\s*:/i.test(cleaned)) {
        const items = cleaned
          .replace(/^(?:tech|stack|technologies)\s*:/i, "")
          .split(/[,|/]/)
          .map((s) => s.trim())
          .filter(Boolean);
        current.technologies.push(...items);
      } else if (cleaned) {
        current.description = current.description
          ? `${current.description} ${cleaned}`
          : cleaned;
      }
    }
  }

  if (current && current.name) {
    entries.push(current);
  }

  // Filter PDF annotation URLs down to project-relevant links (excluding profile social links)
  const repoLinks = links.filter((u) =>
    /github\.com\/[^/]+\/[^/]+/i.test(u)
  );
  const deployLinks = links.filter(
    (u) =>
      !/github\.com|linkedin\.com|twitter\.com|x\.com|leetcode\.com|hackerrank\.com|codechef\.com|codeforces\.com|mailto:/i.test(
        u
      ) &&
      entries.some(
        (p) =>
          u.toLowerCase().includes(p.name.toLowerCase().replace(/\s+/g, "")) ||
          /vercel\.app|netlify\.app|render\.com|herokuapp\.com|pages\.dev/i.test(u)
      )
  );

  // Exclude candidate's personal portfolio root URL from deployLinks if present first and named portfolio/dev
  const nonPortfolioDeployLinks = deployLinks.filter(
    (u) =>
      entries.some((p) =>
        u.toLowerCase().includes(p.name.toLowerCase().replace(/\s+/g, ""))
      ) || deployLinks.indexOf(u) > 0
  );

  entries.forEach((proj, idx) => {
    const slug = proj.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!proj.githubUrl) {
      const exactRepo = repoLinks.find((url) =>
        url.toLowerCase().replace(/[^a-z0-9]/g, "").includes(slug)
      );
      proj.githubUrl = exactRepo || repoLinks[idx] || "";
    }
    if (!proj.liveUrl) {
      const exactDeploy = nonPortfolioDeployLinks.find((url) =>
        url.toLowerCase().replace(/[^a-z0-9]/g, "").includes(slug)
      );
      proj.liveUrl = exactDeploy || "";
    }
  });

  return entries;
}

function parseResumeDeterministically(
  text: string,
  links: string[]
): ParsedResumeData {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const { headerLines, sections } = splitResumeSections(lines);

  const fullTextAndLinks = `${text}\n${links.join("\n")}`;

  // Personal contact info (supports both text occurrences & mailto annotations)
  const mailtoUrl = links.find((u) => /^mailto:/i.test(u));
  const mailtoEmail = mailtoUrl ? mailtoUrl.replace(/^mailto:/i, "").trim() : "";
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch?.[0] || mailtoEmail;

  const phoneMatch = text.match(
    /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4,5}/
  );

  const allUrls = Array.from(
    new Set([
      ...(fullTextAndLinks.match(/https?:\/\/[^\s,;)>]+/gi) ?? []),
      ...links.filter((u) => /^https?:\/\//i.test(u)),
    ])
  ).map((u) => u.replace(/[.,;)]+$/, ""));

  // Prefer root GitHub profile URL (github.com/user) before repo URLs (github.com/user/repo)
  const githubProfileUrl = allUrls.find((u) =>
    /^https?:\/\/(?:www\.)?github\.com\/[^/?#\s]+\/?$/i.test(u)
  );
  const githubUrl =
    githubProfileUrl ??
    allUrls.find((u) => /github\.com\/[^/\s]+/i.test(u)) ??
    "";

  const linkedinUrl =
    allUrls.find((u) => /linkedin\.com\/in\/[^/\s]+/i.test(u)) ?? "";

  const projects = extractProjectsFromLines(sections.projects, allUrls);
  const projectUrls = new Set(
    projects.flatMap((p) => [p.liveUrl, p.githubUrl]).filter(Boolean)
  );

  const portfolioUrl =
    allUrls.find(
      (u) =>
        !/github\.com|linkedin\.com|twitter\.com|x\.com|leetcode\.com|hackerrank\.com|codechef\.com|codeforces\.com|mailto:/i.test(
          u
        ) && !projectUrls.has(u)
    ) ?? "";

  // Full name: clean first header line without icons/contact tokens
  const firstCandidate = cleanGlyphTokens(headerLines[0] ?? "");
  const fullName =
    firstCandidate &&
    !firstCandidate.includes("@") &&
    !/https?:\/\//i.test(firstCandidate) &&
    !/\d{4}/.test(firstCandidate)
      ? firstCandidate.split(/[|•]/)[0].trim()
      : "";

  const headerCleaned = headerLines
    .slice(1, 5)
    .map((l) => cleanGlyphTokens(l))
    .join(" | ");
  const locationMatch = headerCleaned.match(
    /\b([A-Za-z][A-Za-z.\s]{1,35},\s*(?:[A-Z]{2}|India|UK|Canada|USA|Germany|Singapore))\b/
  );
  const headlineLine = headerLines.find((line, idx) => {
    const cleaned = cleanGlyphTokens(line);
    return (
      idx > 0 &&
      idx <= 3 &&
      cleaned.length >= 4 &&
      cleaned.length <= 75 &&
      !cleaned.includes("@") &&
      !/https?:\/\//i.test(cleaned) &&
      !/\d{3}[-.\s]?\d{4}/.test(cleaned) &&
      !/\b(linkedin|github|portfolio|leetcode|hackerrank|codechef|india)\b/i.test(
        cleaned
      )
    );
  });

  // Extract explicit skills strictly from text occurrences
  const foundSkillsMap = new Map<string, SkillCategory>();
  for (const item of SKILL_DICTIONARY) {
    if (item.patterns.some((p) => p.test(text))) {
      foundSkillsMap.set(item.label, item.category);
    }
  }

  // Also capture explicit comma-separated items inside Skills section if labeled
  for (const line of sections.skills) {
    const colonIdx = line.indexOf(":");
    const prefix = colonIdx >= 0 ? line.slice(0, colonIdx).toLowerCase() : "";
    const content = colonIdx >= 0 ? line.slice(colonIdx + 1) : line;
    let inferredCat: SkillCategory = "other";
    if (/language/.test(prefix)) inferredCat = "programming_language";
    else if (/framework/.test(prefix)) inferredCat = "framework";
    else if (/librar/.test(prefix)) inferredCat = "library";
    else if (/database|db|storage/.test(prefix)) inferredCat = "database";
    else if (/tool|devops|cloud|platform/.test(prefix)) inferredCat = "developer_tool";

    for (const token of content.split(/[,|•]/)) {
      const cleaned = cleanGlyphTokens(token);
      if (
        cleaned.length >= 2 &&
        cleaned.length <= 32 &&
        !/^(skills|languages|frameworks|tools|databases|libraries|prisma orm)$/i.test(
          cleaned
        )
      ) {
        const existingKey = Array.from(foundSkillsMap.keys()).find(
          (k) => k.toLowerCase() === cleaned.toLowerCase()
        );
        if (!existingKey) {
          foundSkillsMap.set(cleaned, inferredCat);
        }
      }
    }
  }

  const skills = Array.from(foundSkillsMap.entries()).map(([name, category]) => ({
    name,
    category,
  }));

  return {
    personal: {
      fullName,
      headline: headlineLine ? cleanGlyphTokens(headlineLine) : "",
      email,
      phone: phoneMatch ? phoneMatch[0].trim() : "",
      currentLocation: locationMatch ? locationMatch[1].trim() : "",
      portfolioUrl,
      githubUrl,
      linkedinUrl,
      summary: sections.summary.join(" ").slice(0, 600),
    },
    education: extractEducationFromLines(sections.education),
    experience: extractExperienceFromLines(sections.experience),
    skills,
    projects,
  };
}

export async function parseResumeText(
  text: string,
  links: string[] = []
): Promise<ResumeParseOutcome> {
  const warnings: string[] = [];
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const data = await parseWithGemini(text, links, geminiKey);
      return {
        data,
        parserProvider: "gemini",
        aiConfigured: true,
        warnings,
      };
    } catch (err) {
      warnings.push(
        `Gemini parsing failed (${
          err instanceof Error ? err.message : "unknown error"
        }); used local deterministic fallback.`
      );
    }
  } else if (openaiKey) {
    try {
      const data = await parseWithOpenAI(text, links, openaiKey);
      return {
        data,
        parserProvider: "openai",
        aiConfigured: true,
        warnings,
      };
    } catch (err) {
      warnings.push(
        `OpenAI parsing failed (${
          err instanceof Error ? err.message : "unknown error"
        }); used local deterministic fallback.`
      );
    }
  } else {
    warnings.push(
      "No AI API key configured (GEMINI_API_KEY or OPENAI_API_KEY). Extracted fields using local structured text parsing — review and confirm below."
    );
  }

  const data = parseResumeDeterministically(text, links);
  return {
    data,
    parserProvider: "heuristic-local",
    aiConfigured: false,
    warnings,
  };
}
