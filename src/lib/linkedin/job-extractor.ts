import {
  detectSkillsFromText,
  detectWorkArrangement,
  extractEligibilityMetadata,
  extractSalaryFromText,
  stripHtmlToText,
} from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import { extractResponsibilityBullets } from "@/lib/discovery/url-inspector";
import { assertSafePublicUrl } from "@/lib/linkedin/url-validator";

export interface ExtractedJobPosterInfo {
  name: string;
  designation: string;
  linkedinProfileUrl: string;
  sourceNote: string;
}

export interface ExtractedLinkedInJob {
  originalLinkedinUrl: string;
  canonicalLinkedinUrl: string;
  linkedinJobId: string;
  extractionStatus: "retrieved_public" | "manual_input_used" | "partial";
  needsManualDescription: boolean;
  accessNote: string;
  title: string;
  company: string;
  companyLinkedinUrl: string;
  companyOfficialWebsite: string;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  experienceRequirements: string;
  minYearsExperience: number | null;
  maxYearsExperience: number | null;
  educationRequirements: string;
  graduationBatchEligibility: string[];
  employmentType: string;
  location: string;
  workArrangement: "Remote" | "Hybrid" | "On-site" | "Unspecified";
  salary: string;
  postedDate: string;
  applicationDeadline: string;
  officialApplicationUrl: string;
  jobPoster: ExtractedJobPosterInfo | null;
  isExpiredOrDeleted: boolean;
  limitations: string[];
}

export interface LinkedInExtractionInput {
  originalUrl: string;
  canonicalUrl: string;
  linkedinJobId: string;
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

interface VisionExtractedJob {
  title?: string;
  company?: string;
  location?: string;
  workArrangement?: string;
  employmentType?: string;
  experienceRequirements?: string;
  educationRequirements?: string;
  salary?: string;
  description?: string;
  jobPosterName?: string;
  jobPosterDesignation?: string;
  officialApplicationUrl?: string;
}

async function tryExtractFromScreenshotWithVision(
  base64: string,
  mimeType: string
): Promise<{ parsed: VisionExtractedJob | null; note: string }> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openAiKey && !geminiKey) {
    return {
      parsed: null,
      note: "Screenshot attached, but OCR/Vision extraction requires OPENAI_API_KEY or GEMINI_API_KEY. Paste any missing description text alongside your screenshot for immediate analysis.",
    };
  }

  const prompt = `Extract ONLY visibly stated job fields from this LinkedIn job screenshot into strict JSON.
Keys: title, company, location, workArrangement (Remote|Hybrid|On-site|Unspecified), employmentType, experienceRequirements, educationRequirements, salary, description, jobPosterName, jobPosterDesignation, officialApplicationUrl.
Do not invent any text not visible in the screenshot.`;

  try {
    if (openAiKey) {
      const res = await fetchWithTimeout(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: prompt },
                  {
                    type: "image_url",
                    image_url: { url: `data:${mimeType};base64,${base64}` },
                  },
                ],
              },
            ],
          }),
        },
        15000
      );
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          return {
            parsed: JSON.parse(content) as VisionExtractedJob,
            note: "Extracted visible details from uploaded screenshot via configured Vision AI.",
          };
        }
      }
    } else if (geminiKey) {
      const res = await fetchWithTimeout(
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
                  { text: prompt },
                  { inlineData: { mimeType, data: base64 } },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        },
        15000
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          return {
            parsed: JSON.parse(raw) as VisionExtractedJob,
            note: "Extracted visible details from uploaded screenshot via configured Gemini Vision AI.",
          };
        }
      }
    }
  } catch {
    return {
      parsed: null,
      note: "Vision extraction failed or timed out; please paste the job description text alongside the screenshot.",
    };
  }

  return {
    parsed: null,
    note: "Could not read text from the screenshot with configured AI service.",
  };
}

function parseJsonLdJobPosting(html: string): {
  title?: string;
  company?: string;
  companyWebsite?: string;
  companyLinkedin?: string;
  description?: string;
  location?: string;
  employmentType?: string;
  datePosted?: string;
  validThrough?: string;
  salary?: string;
} | null {
  const scripts = Array.from(
    html.matchAll(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    )
  );
  for (const m of scripts) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const item of items) {
        if (item?.["@type"] === "JobPosting") {
          const loc = item.jobLocation?.address
            ? [
                item.jobLocation.address.addressLocality,
                item.jobLocation.address.addressRegion,
                item.jobLocation.address.addressCountry,
              ]
                .filter(Boolean)
                .join(", ")
            : "";
          const sameAs =
            typeof item.hiringOrganization?.sameAs === "string"
              ? item.hiringOrganization.sameAs
              : "";
          return {
            title: typeof item.title === "string" ? item.title : undefined,
            company:
              typeof item.hiringOrganization?.name === "string"
                ? item.hiringOrganization.name
                : undefined,
            companyLinkedin: /linkedin\.com\/company/i.test(sameAs) ? sameAs : "",
            companyWebsite:
              sameAs && !/linkedin\.com/i.test(sameAs) ? sameAs : "",
            description:
              typeof item.description === "string"
                ? stripHtmlToText(item.description)
                : undefined,
            location: loc || undefined,
            employmentType:
              typeof item.employmentType === "string"
                ? item.employmentType
                : undefined,
            datePosted:
              typeof item.datePosted === "string" ? item.datePosted : undefined,
            validThrough:
              typeof item.validThrough === "string"
                ? item.validThrough
                : undefined,
          };
        }
      }
    } catch {
      // ignore invalid script blocks
    }
  }
  return null;
}

function extractPublicLinkedinPoster(html: string): ExtractedJobPosterInfo | null {
  // Public LinkedIn job view HTML exposes poster card ONLY when publicly visible without authwall
  const cardMatch = html.match(
    /message-the-recruiter[\s\S]{0,1800}?href=["'](https:\/\/(?:www\.)?linkedin\.com\/in\/[^"'?#]+)/i
  );
  const nameMatch = html.match(
    /base-main-card__title[^>]*>([\s\S]{2,80}?)<\/h3>/i
  );
  const roleMatch = html.match(
    /base-main-card__subtitle[^>]*>([\s\S]{2,120}?)<\/h4>/i
  );
  if (cardMatch?.[1] && nameMatch?.[1]) {
    return {
      name: stripHtmlToText(nameMatch[1]),
      designation: roleMatch?.[1] ? stripHtmlToText(roleMatch[1]) : "Job Poster",
      linkedinProfileUrl: cardMatch[1],
      sourceNote: "Extracted from LinkedIn public job poster card",
    };
  }
  return null;
}

function extractInlineJobMetadata(text: string) {
  const empMatch = text.match(
    /\b(Full[- ]time|Part[- ]time|Internship|Contract|Graduate Programme)\b/i
  );
  const companyLinkedinMatch = text.match(
    /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/company\/[a-zA-Z0-9\-_%]+/i
  );
  const personLinkedinMatch = text.match(
    /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[a-zA-Z0-9\-_%]+/i
  );
  const externalUrls = Array.from(
    text.matchAll(/https?:\/\/[^\s)<>"]+/gi)
  )
    .map((m) => m[0].replace(/[.,;:!?]+$/, ""))
    .filter((u) => !/linkedin\.com|lnkd\.in/i.test(u));

  const officialApply =
    externalUrls.find((u) =>
      /careers|jobs|greenhouse|lever|ashby|workday|icims|smartrecruiters|apply/i.test(
        u
      )
    ) || "";
  const companyWebsite =
    externalUrls.find(
      (u) =>
        !/greenhouse\.io|lever\.co|ashbyhq\.com|myworkdayjobs\.com|icims\.com|smartrecruiters\.com|github\.com|x\.com|twitter\.com|youtube\.com/i.test(
          u
        )
    ) || "";

  const postedLine = text.match(
    /(?:posted|reposted)\s*(?:on|:)?\s*([^\n.;]{3,40})/i
  )?.[1];
  const deadlineLine = text.match(
    /(?:deadline|apply\s+by|last\s+date|closes)\s*(?:on|:)?\s*([^\n.;]{3,40})/i
  )?.[1];
  const posterLine = text.match(
    /(?:posted\s+by|recruiter|hiring\s+manager|talent\s+acquisition|contact)\s*[:\-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/i
  )?.[1];

  return {
    employmentType: empMatch?.[1] || "",
    companyLinkedinUrl: companyLinkedinMatch?.[0] || "",
    personLinkedinUrl: personLinkedinMatch?.[0] || "",
    officialApplicationUrl: officialApply,
    companyOfficialWebsite: companyWebsite,
    postedDate: postedLine?.trim() || "",
    applicationDeadline: deadlineLine?.trim() || "",
    posterName: posterLine?.trim() || "",
  };
}

/**
 * Retrieves publicly accessible LinkedIn job metadata without bypassing auth/CAPTCHA
 * and gracefully coordinates manual JD or screenshot details when restricted.
 */
export async function extractLinkedInJobDetails(
  input: LinkedInExtractionInput
): Promise<ExtractedLinkedInJob> {
  const limitations: string[] = [];
  let title = input.titleHint?.trim() || "";
  let company = input.companyHint?.trim() || "";
  let location = input.locationHint?.trim() || "";
  let workArrangement: ExtractedLinkedInJob["workArrangement"] = "Unspecified";
  let employmentType = "";
  let experienceRequirements = "";
  let educationRequirements = "";
  let salary = "";
  let postedDate = "";
  let applicationDeadline = "";
  let description = input.manualDescription?.trim() || "";
  let companyLinkedinUrl = "";
  let companyOfficialWebsite = "";
  let officialApplicationUrl = input.officialApplicationUrlHint?.trim() || "";
  let jobPoster: ExtractedJobPosterInfo | null = null;
  let isExpiredOrDeleted = false;
  let extractionStatus: ExtractedLinkedInJob["extractionStatus"] = description
    ? "manual_input_used"
    : "partial";
  let accessNote = "";

  if (input.posterNameHint?.trim()) {
    jobPoster = {
      name: input.posterNameHint.trim(),
      designation: input.posterRoleHint?.trim() || "Recruiter / Job Poster",
      linkedinProfileUrl: input.posterLinkedinUrlHint?.trim() || "",
      sourceNote: "Provided from LinkedIn job posting details",
    };
  }

  // 1. Vision extraction if user attached a screenshot
  if (input.screenshotBase64 && input.screenshotMimeType) {
    const vision = await tryExtractFromScreenshotWithVision(
      input.screenshotBase64,
      input.screenshotMimeType
    );
    if (vision.parsed) {
      title = title || vision.parsed.title?.trim() || "";
      company = company || vision.parsed.company?.trim() || "";
      location = location || vision.parsed.location?.trim() || "";
      employmentType = employmentType || vision.parsed.employmentType?.trim() || "";
      experienceRequirements =
        experienceRequirements ||
        vision.parsed.experienceRequirements?.trim() ||
        "";
      educationRequirements =
        educationRequirements || vision.parsed.educationRequirements?.trim() || "";
      salary = salary || vision.parsed.salary?.trim() || "";
      officialApplicationUrl =
        officialApplicationUrl ||
        vision.parsed.officialApplicationUrl?.trim() ||
        "";
      if (!description && vision.parsed.description) {
        description = vision.parsed.description.trim();
        extractionStatus = "manual_input_used";
      }
      if (!jobPoster && vision.parsed.jobPosterName?.trim()) {
        jobPoster = {
          name: vision.parsed.jobPosterName.trim(),
          designation:
            vision.parsed.jobPosterDesignation?.trim() || "Job Poster",
          linkedinProfileUrl: "",
          sourceNote: "Visible in uploaded LinkedIn screenshot",
        };
      }
      accessNote = vision.note;
    } else {
      limitations.push(vision.note);
    }
  }

  // 2. Permitted public LinkedIn HTTP fetch when description is not yet complete
  if (!description) {
    try {
      await assertSafePublicUrl(input.canonicalUrl);
      const res = await fetchWithTimeout(
        input.canonicalUrl,
        {
          method: "GET",
          redirect: "manual",
          headers: {
            Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
          },
        },
        7000
      );

      if (res.status === 404 || res.status === 410) {
        isExpiredOrDeleted = true;
        accessNote = `LinkedIn returned HTTP ${res.status} — this job posting appears deleted or closed.`;
        limitations.push(accessNote);
      } else if (res.status >= 300 && res.status < 400) {
        const locHeader = res.headers.get("location") || "";
        accessNote = /authwall|login|checkpoint/i.test(locHeader)
          ? "LinkedIn requires authentication to view this posting. KOKOMI will not bypass login restrictions — paste the job description or upload a screenshot below."
          : `LinkedIn redirected the public job endpoint (HTTP ${res.status}). Paste the job details manually to continue analysis.`;
        limitations.push(accessNote);
      } else if (!res.ok) {
        accessNote = `LinkedIn restricted automated retrieval (HTTP ${res.status}). Paste the job description or upload a screenshot so KOKOMI can evaluate the role honestly.`;
        limitations.push(accessNote);
      } else {
        const html = await res.text();
        if (
          /authwall|uas\/login|checkpoint\/challenge|captcha|verify you are human/i.test(
            html.slice(0, 12000)
          )
        ) {
          accessNote =
            "LinkedIn presented a login or verification gate. KOKOMI never bypasses access controls — paste the job description or attach a screenshot below.";
          limitations.push(accessNote);
        } else {
          const ld = parseJsonLdJobPosting(html);
          const metaTitle = stripHtmlToText(
            /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1] ?? ""
          );
          const h1Title = stripHtmlToText(
            /top-card-layout__title[^>]*>([\s\S]{2,180}?)<\/h1>/i.exec(
              html
            )?.[1] ?? ""
          );
          const orgMatch = stripHtmlToText(
            /topcard__org-name-link[^>]*>([\s\S]{1,120}?)<\/a>/i.exec(
              html
            )?.[1] ?? ""
          );
          const orgHref =
            /topcard__org-name-link[^>]*href=["'](https?:\/\/[^"'?#]+)/i.exec(
              html
            )?.[1] ?? "";
          const locMatch = stripHtmlToText(
            /topcard__flavor--bullet[^>]*>([\s\S]{2,100}?)<\/span>/i.exec(
              html
            )?.[1] ?? ""
          );
          const bodyHtmlMatch =
            /show-more-less-html__markup[^>]*>([\s\S]{40,15000}?)<\/div>/i.exec(
              html
            )?.[1] ?? "";

          title =
            title ||
            ld?.title ||
            h1Title ||
            metaTitle.replace(/\s*\|\s*LinkedIn.*$/i, "").split(/\s+at\s+/i)[0] ||
            "";
          company = company || ld?.company || orgMatch || "";
          location = location || ld?.location || locMatch || "";
          companyLinkedinUrl =
            companyLinkedinUrl || ld?.companyLinkedin || orgHref || "";
          companyOfficialWebsite =
            companyOfficialWebsite || ld?.companyWebsite || "";
          employmentType = employmentType || ld?.employmentType || "";
          postedDate = postedDate || ld?.datePosted || "";
          applicationDeadline = applicationDeadline || ld?.validThrough || "";
          description =
            ld?.description || stripHtmlToText(bodyHtmlMatch) || "";

          if (!jobPoster) {
            jobPoster = extractPublicLinkedinPoster(html);
          }

          if (description.length >= 100) {
            extractionStatus = "retrieved_public";
            accessNote = "Retrieved publicly accessible LinkedIn job listing.";
          } else {
            accessNote =
              "LinkedIn returned limited public text for this posting. Paste the job description or upload a screenshot to analyze full skills and eligibility.";
            limitations.push(accessNote);
          }
        }
      }
    } catch {
      accessNote =
        "Could not retrieve this LinkedIn page directly over HTTP without bypassing site controls. Paste the job description or upload a screenshot below.";
      limitations.push(accessNote);
    }
  }

  const needsManualDescription = (!description || (extractionStatus !== 'manual_input_used' && description.trim().length < 100)) && !isExpiredOrDeleted;
  if (needsManualDescription) {
    return {
      originalLinkedinUrl: input.originalUrl,
      canonicalLinkedinUrl: input.canonicalUrl,
      linkedinJobId: input.linkedinJobId,
      extractionStatus: "partial",
      needsManualDescription: true,
      accessNote:
        accessNote ||
        "LinkedIn restricts unauthenticated retrieval. Paste the job description or upload a screenshot below.",
      title,
      company,
      companyLinkedinUrl,
      companyOfficialWebsite,
      description: "",
      responsibilities: [],
      requiredSkills: [],
      preferredSkills: [],
      experienceRequirements,
      minYearsExperience: null,
      maxYearsExperience: null,
      educationRequirements,
      graduationBatchEligibility: [],
      employmentType,
      location,
      workArrangement,
      salary,
      postedDate,
      applicationDeadline,
      officialApplicationUrl,
      jobPoster,
      isExpiredOrDeleted,
      limitations,
    };
  }

  // 3. Parse structured job details from description & inline cues
  const inline = extractInlineJobMetadata(description);
  if (!title) {
    const firstLine = description.split(/\r?\n/).find((l) => l.trim().length > 3);
    title = firstLine ? firstLine.trim().slice(0, 120) : "LinkedIn Job Posting";
  }
  if (!location) {
    const locRegex = description.match(
      /(?:location|based in|office)\s*[:\-]\s*([^\n.;]{2,60})/i
    );
    const cityMatch = description.match(
      /\b(Bengaluru|Bangalore|Hyderabad|Pune|Mumbai|Chennai|Noida|Gurugram|Delhi NCR|India|Remote)\b/i
    );
    location = locRegex?.[1]?.trim() || cityMatch?.[1] || "Unspecified";
  }

  workArrangement = detectWorkArrangement(location, description);
  const skills = detectSkillsFromText(`${title}\n${description}`);
  const eligibility = extractEligibilityMetadata(title, description);
  const responsibilities = extractResponsibilityBullets(description);

  const expTextMatch = description.match(
    /\b(\d+\s*(?:\+|to|-|–)?\s*\d*\s*(?:years?|yrs?)\s*(?:of)?\s*(?:experience|exp)?|freshers?|entry[- ]level|new\s+grad(?:uate)?s?)\b/i
  );
  experienceRequirements =
    experienceRequirements ||
    expTextMatch?.[0]?.trim() ||
    (eligibility.minYearsExperience !== null
      ? `${eligibility.minYearsExperience}+ years`
      : "");

  salary = salary || extractSalaryFromText(description);
  employmentType = employmentType || inline.employmentType || "";
  companyLinkedinUrl = companyLinkedinUrl || inline.companyLinkedinUrl;
  companyOfficialWebsite =
    companyOfficialWebsite || inline.companyOfficialWebsite;
  officialApplicationUrl =
    officialApplicationUrl || inline.officialApplicationUrl;
  postedDate = postedDate || inline.postedDate;
  applicationDeadline = applicationDeadline || inline.applicationDeadline;

  if (!jobPoster && inline.posterName) {
    jobPoster = {
      name: inline.posterName,
      designation: "Named Contact in Listing",
      linkedinProfileUrl: inline.personLinkedinUrl,
      sourceNote: "Extracted from pasted job description",
    };
  } else if (jobPoster && !jobPoster.linkedinProfileUrl && inline.personLinkedinUrl) {
    jobPoster.linkedinProfileUrl = inline.personLinkedinUrl;
  }

  if (/\b(?:no longer accepting applications|position has been filled|job expired)\b/i.test(description)) {
    isExpiredOrDeleted = true;
    limitations.push("Job description text indicates the vacancy may no longer be open.");
  }

  return {
    originalLinkedinUrl: input.originalUrl,
    canonicalLinkedinUrl: input.canonicalUrl,
    linkedinJobId: input.linkedinJobId,
    extractionStatus: isExpiredOrDeleted ? "partial" : extractionStatus,
    needsManualDescription: false,
    accessNote:
      accessNote ||
      "Extracted job details from your provided LinkedIn listing context.",
    title,
    company: company || "Unverified Employer",
    companyLinkedinUrl,
    companyOfficialWebsite,
    description,
    responsibilities,
    requiredSkills: skills.required,
    preferredSkills: skills.preferred,
    experienceRequirements,
    minYearsExperience: eligibility.minYearsExperience,
    maxYearsExperience: eligibility.maxYearsExperience,
    educationRequirements:
      educationRequirements || eligibility.educationRequirements,
    graduationBatchEligibility: eligibility.eligibleBatches,
    employmentType,
    location,
    workArrangement,
    salary,
    postedDate,
    applicationDeadline,
    officialApplicationUrl,
    jobPoster,
    isExpiredOrDeleted,
    limitations,
  };
}
