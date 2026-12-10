import { prisma } from "@/lib/db";
import { inspectManualXUrl } from "@/lib/discovery/adapters/social-x";
import { upsertCompanyTrustRecord } from "@/lib/discovery/company-trust";
import { stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import { hydrateOpportunity } from "@/lib/discovery/query-service";
import { lookupPublicRecruiterContacts } from "@/lib/discovery/recruiter-lookup";
import { reverifyOpportunityById } from "@/lib/discovery/reverify";
import { upsertDiscoveredListing } from "@/lib/discovery/sync-engine";
import { getFullCandidateProfile } from "@/lib/profile-service";
import type {
  DiscoveredOpportunity,
  DiscoveryPlatform,
  RecruiterLookupResult,
} from "@/types/kokomi";

export interface JobUrlInspectionInput {
  url: string;
  title?: string;
  company?: string;
  location?: string;
  manualDescription?: string;
  officialApplicationUrl?: string;
}

export interface JobUrlInspectionOutcome {
  submittedUrl: string;
  platform: DiscoveryPlatform;
  needsManualDescription: boolean;
  accessNote: string;
  opportunity?: DiscoveredOpportunity;
  responsibilities: string[];
  recruiterLookup?: RecruiterLookupResult;
}

export function inferPlatformFromUrl(url: string): DiscoveryPlatform {
  const lower = url.toLowerCase();
  if (lower.includes("x.com/") || lower.includes("twitter.com/")) return "x";
  if (lower.includes("linkedin.com/")) return "linkedin";
  if (lower.includes("reddit.com/")) return "reddit";
  if (lower.includes("news.ycombinator.com/")) return "hackernews";
  if (
    lower.includes("boards.greenhouse.io") ||
    lower.includes("job-boards.greenhouse.io") ||
    lower.includes("gh_jid=")
  )
    return "greenhouse";
  if (lower.includes("jobs.lever.co")) return "lever";
  if (lower.includes("jobs.ashbyhq.com")) return "ashby";
  if (lower.includes("amazon.jobs")) return "amazon_jobs";
  return "manual";
}

export function extractResponsibilityBullets(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[•\-*\u2022]\s*/, "").trim())
    .filter((l) => l.length >= 24 && l.length <= 260);

  const respIdx = lines.findIndex((l) =>
    /\b(responsibilities|what you(?:'ll| will) do|your role|in this role)\b/i.test(
      l
    )
  );
  if (respIdx >= 0) {
    return lines.slice(respIdx + 1, respIdx + 7);
  }
  return lines
    .filter((l) =>
      /\b(build|design|develop|collaborate|architect|implement|maintain|write|own|scale|lead)\b/i.test(
        l
      )
    )
    .slice(0, 6);
}

function tryExtractJsonLdJobPosting(html: string): {
  title?: string;
  company?: string;
  description?: string;
  location?: string;
  employmentType?: string;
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
          return {
            title: typeof item.title === "string" ? item.title : undefined,
            company:
              typeof item.hiringOrganization?.name === "string"
                ? item.hiringOrganization.name
                : undefined,
            description:
              typeof item.description === "string"
                ? stripHtmlToText(item.description)
                : undefined,
            location: loc || undefined,
            employmentType:
              typeof item.employmentType === "string"
                ? item.employmentType
                : undefined,
          };
        }
      }
    } catch {
      // Ignore malformed script tag
    }
  }
  return null;
}

function inferEmployerNameFromHost(url: string, metaTitle: string): string {
  // Check common "Role at Company" or "Company - Role" patterns in <title>
  const atMatch = metaTitle.match(/\bat\s+([A-Z][A-Za-z0-9&.\- ]{1,35})/);
  if (atMatch?.[1]) return atMatch[1].trim();
  const dashParts = metaTitle.split(/\s*[|\-–—]\s*/).filter(Boolean);
  if (dashParts.length >= 2) {
    const tail = dashParts[dashParts.length - 1];
    if (tail && !/greenhouse|lever|ashby|careers|jobs/i.test(tail)) {
      return tail.trim();
    }
  }
  try {
    const parts = new URL(url).hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .split(".");
    if (parts.length >= 2 && parts[0] !== "boards" && parts[0] !== "jobs") {
      return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    }
  } catch {
    // ignore
  }
  return "";
}

/**
 * Permitted job link inspector: retrieves accessible ATS/HTML/JSON-LD/X metadata,
 * requests manual description cleanly when blocked/inaccessible, and runs full
 * verification, qualification, company trust, and recruiter lookup pipelines.
 */
export async function inspectAndSaveJobUrl(
  input: JobUrlInspectionInput
): Promise<JobUrlInspectionOutcome> {
  const cleanUrl = input.url.trim();
  const platform = inferPlatformFromUrl(cleanUrl);
  let title = input.title?.trim() || "";
  let company = input.company?.trim() || "";
  let location = input.location?.trim() || "";
  let description = input.manualDescription?.trim() || "";
  let employmentType = "";
  let authorHandle = "";
  let authorName = "";
  let isOfficialAts = false;
  let isOfficialCareerSite = false;
  let officialApplicationUrl = input.officialApplicationUrl?.trim() || "";
  let accessNote = "";
  let blockedOrEmptyRemotePage = false;

  // 1. Direct ATS JSON fetch when Greenhouse/Lever job URL (or gh_jid param) is pasted
  const ghMatch = cleanUrl.match(
    /(?:boards|job-boards)\.greenhouse\.io\/([^/]+)\/jobs\/(\d+)/i
  );
  const ghJidMatch = !ghMatch ? cleanUrl.match(/[?&]gh_jid=(\d+)/i) : null;
  const ghBoardFromHost = ghJidMatch
    ? cleanUrl.match(/https?:\/\/(?:www\.)?([^./]+)\./i)?.[1]
    : undefined;
  const effectiveGhBoard = ghMatch?.[1] || ghBoardFromHost;
  const effectiveGhJobId = ghMatch?.[2] || ghJidMatch?.[1];
  const leverMatch = cleanUrl.match(/jobs\.lever\.co\/([^/]+)\/([a-f0-9-]+)/i);

  if (effectiveGhBoard && effectiveGhJobId && !description) {
    const board = effectiveGhBoard;
    const jobId = effectiveGhJobId;
    try {
      const apiRes = await fetchWithTimeout(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
          board
        )}/jobs/${encodeURIComponent(jobId)}?content=true`,
        { headers: { Accept: "application/json" } },
        10000
      );
      if (apiRes.ok) {
        const gh = (await apiRes.json()) as {
          title?: string;
          content?: string;
          location?: { name?: string };
          absolute_url?: string;
          company_name?: string;
        };
        title = title || gh.title || "";
        company =
          company ||
          gh.company_name ||
          board.charAt(0).toUpperCase() + board.slice(1);
        location = location || gh.location?.name || "";
        description = stripHtmlToText(gh.content ?? "");
        officialApplicationUrl =
          officialApplicationUrl || gh.absolute_url || cleanUrl;
        isOfficialAts = true;
        accessNote = `Retrieved verified Greenhouse job payload (${board}).`;
      }
    } catch {
      // fall through to standard fetch / manual fallback
    }
  } else if (leverMatch && !description) {
    const [, board, jobId] = leverMatch;
    try {
      const apiRes = await fetchWithTimeout(
        `https://api.lever.co/v0/postings/${encodeURIComponent(
          board
        )}/${encodeURIComponent(jobId)}`,
        { headers: { Accept: "application/json" } },
        10000
      );
      if (apiRes.ok) {
        const lv = (await apiRes.json()) as {
          text?: string;
          descriptionPlain?: string;
          description?: string;
          hostedUrl?: string;
          categories?: { location?: string; commitment?: string };
        };
        title = title || lv.text || "";
        company = company || board.charAt(0).toUpperCase() + board.slice(1);
        location = location || lv.categories?.location || "";
        description =
          lv.descriptionPlain?.trim() || stripHtmlToText(lv.description ?? "");
        employmentType = lv.categories?.commitment || "";
        officialApplicationUrl =
          officialApplicationUrl || lv.hostedUrl || cleanUrl;
        isOfficialAts = true;
        accessNote = `Retrieved verified Lever job payload (${board}).`;
      }
    } catch {
      // fall through
    }
  }

  // 2. X / LinkedIn / Permitted Public HTML Inspection
  if (!description && platform === "x") {
    const oembed = await inspectManualXUrl(cleanUrl);
    if (oembed) {
      authorHandle = oembed.authorHandle || "";
      authorName = oembed.authorName || "";
      description = oembed.description || "";
      company = company || oembed.authorName || "";
      title = title || description.slice(0, 100);
      accessNote = "Retrieved public X announcement via official oEmbed.";
    } else {
      blockedOrEmptyRemotePage = true;
      accessNote =
        "Could not retrieve full text from X automatically; paste the post or job description text below so KOKOMI can extract and verify it.";
    }
  } else if (!description && platform === "linkedin") {
    blockedOrEmptyRemotePage = true;
    accessNote =
      "LinkedIn restricts automated page reads without bypassing access controls. Paste the job title, company, and job description text below so KOKOMI can analyze fit, verify legitimacy, and check contacts.";
  } else if (!description) {
    try {
      const res = await fetchWithTimeout(
        cleanUrl,
        {
          method: "GET",
          redirect: "follow",
          headers: { Accept: "text/html,application/json;q=0.9,*/*;q=0.8" },
        },
        7000
      );

      if (!res.ok) {
        blockedOrEmptyRemotePage = true;
        accessNote = `The target page returned HTTP ${res.status} and cannot be read automatically. Paste the job description text manually below to analyze this role.`;
      } else {
        const html = await res.text();
        if (
          /captcha|verify you are human|cf-turnstile|enable javascript/i.test(
            html.slice(0, 8000)
          )
        ) {
          blockedOrEmptyRemotePage = true;
          accessNote =
            "The target page uses a JavaScript/anti-bot gate that KOKOMI will not bypass. Paste the job description manually to analyze this opportunity.";
        } else {
          const ld = tryExtractJsonLdJobPosting(html);
          const metaTitle =
            stripHtmlToText(
              /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1] ?? ""
            ).slice(0, 140) || "";
          const ogDesc =
            stripHtmlToText(
              /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i.exec(
                html
              )?.[1] ?? ""
            ) || "";
          const bodyText = stripHtmlToText(html);

          title = title || ld?.title || metaTitle.split(/\s*[|\-–—]\s*/)[0] || "";
          company =
            company ||
            ld?.company ||
            inferEmployerNameFromHost(cleanUrl, metaTitle) ||
            "";
          location = location || ld?.location || "";
          employmentType = ld?.employmentType || "";
          description =
            ld?.description ||
            (bodyText.length >= 220 ? bodyText.slice(0, 7000) : ogDesc);

          if (!description || description.length < 120) {
            blockedOrEmptyRemotePage = true;
            accessNote =
              "The page rendered too little accessible text (likely client-side rendered). Please paste the job description manually to extract skills, location, and eligibility.";
          } else {
            officialApplicationUrl = officialApplicationUrl || cleanUrl;
            isOfficialCareerSite = !["reddit", "hackernews", "x", "linkedin"].includes(
              platform
            );
            accessNote = `Retrieved permitted job details from ${new URL(cleanUrl).hostname}.`;
          }
        }
      }
    } catch {
      blockedOrEmptyRemotePage = true;
      accessNote =
        "Could not access this URL directly over HTTP. Please paste the job description manually so KOKOMI can evaluate it honestly.";
    }
  }

  if (blockedOrEmptyRemotePage && !input.manualDescription?.trim()) {
    return {
      submittedUrl: cleanUrl,
      platform,
      needsManualDescription: true,
      accessNote,
      responsibilities: [],
    };
  }

  // If manual description was pasted alongside a URL
  if (input.manualDescription?.trim()) {
    description = input.manualDescription.trim();
    if (!title) {
      const firstLine = description.split(/\r?\n/).find((l) => l.trim().length > 3);
      title = firstLine ? firstLine.trim().slice(0, 120) : `Submitted Role (${platform})`;
    }
    if (!location) {
      const locLine = description.match(
        /(?:location|based in|office)\s*[:\-]\s*([^\n.;]{2,60})/i
      )?.[1];
      if (locLine) location = locLine.trim();
    }
    accessNote =
      accessNote ||
      "Analyzed from your pasted job description alongside the preserved source URL.";
  }

  const resolvedCompany =
    company ||
    inferEmployerNameFromHost(cleanUrl, title) ||
    "Unverified Employer";
  const resolvedTitle = title || `Submitted role (${platform})`;
  const resolvedLocation =
    location ||
    (/\b(bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurugram|india)\b/i.test(
      description
    )
      ? description.match(
          /\b(Bengaluru|Bangalore|Hyderabad|Pune|Mumbai|Chennai|Noida|Gurugram|India)\b/i
        )?.[1] || "India"
      : "Unspecified");

  const upsert = await upsertDiscoveredListing({
    externalId: `url-${cleanUrl}`,
    platform,
    title: resolvedTitle,
    company: resolvedCompany,
    description,
    location: resolvedLocation,
    employmentType,
    originalAnnouncementUrl: cleanUrl,
    officialApplicationUrl:
      officialApplicationUrl ||
      (isOfficialAts || isOfficialCareerSite ? cleanUrl : ""),
    authorHandle,
    authorName,
    postedAt: new Date(),
    isOfficialAts,
    isOfficialCareerSite,
  });

  await upsertCompanyTrustRecord({
    companyName: resolvedCompany,
    officialApplicationUrl: officialApplicationUrl || cleanUrl,
    isOfficialAts,
    isOfficialCareerSite,
  });

  await reverifyOpportunityById(upsert.jobId).catch(() => {});

  const [profile, row] = await Promise.all([
    getFullCandidateProfile(),
    prisma.discoveredJob.findUnique({
      where: { id: upsert.jobId },
      include: { companyTrust: true },
    }),
  ]);

  if (!row) {
    return {
      submittedUrl: cleanUrl,
      platform,
      needsManualDescription: true,
      accessNote: "Failed to persist inspected job.",
      responsibilities: [],
    };
  }

  const opportunity = hydrateOpportunity(row, profile);
  const responsibilities = extractResponsibilityBullets(description);
  const recruiterLookup = await lookupPublicRecruiterContacts(
    opportunity,
    description
  );

  return {
    submittedUrl: cleanUrl,
    platform,
    needsManualDescription: false,
    accessNote,
    opportunity,
    responsibilities,
    recruiterLookup,
  };
}
