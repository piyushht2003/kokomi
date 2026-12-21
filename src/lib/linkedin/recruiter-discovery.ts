import { stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import type { ExtractedLinkedInJob } from "@/lib/linkedin/job-extractor";
import { assertSafePublicUrl } from "@/lib/linkedin/url-validator";
import type {
  CompanyIntelligenceReport,
  LinkedInDiscoveredRecruiter,
} from "@/types/kokomi";

const RECRUITING_TITLE_REGEX =
  /\b(talent\s+acquisition|technical\s+recruiter|it\s+recruiter|recruiter|recruiting|recruitment\s+manager|hr\s+business\s+partner|hrbp|human\s+resources|people\s+(?:ops|operations|partner)|hiring\s+manager|engineering\s+manager|campus\s+recruiting|university\s+recruiting)\b/i;

const GENERIC_TEAM_PATHS = ["/careers", "/jobs", "/about", "/team", "/contact"];

function computeRecruiterRelevanceScore(params: {
  company: string;
  title: string;
  location: string;
  designation: string;
  association: string;
  isDirectPoster: boolean;
  departmentContext: string;
}): number {
  let score = 0;
  if (params.isDirectPoster) score += 35;
  if (
    /\b(talent acquisition|technical recruiter|it recruiter|recruitment manager|hr business partner|campus|university)\b/i.test(
      params.designation
    )
  ) {
    score += 30;
  } else if (RECRUITING_TITLE_REGEX.test(params.designation)) {
    score += 22;
  }

  if (params.company && params.company !== "Unverified Employer") {
    score += 20;
  }
  if (
    /\b(tech|technical|software|engineering|product|campus|early career|graduate)\b/i.test(
      `${params.designation} ${params.association}`
    ) &&
    /\b(engineer|developer|software|frontend|full stack|sde)\b/i.test(
      `${params.title} ${params.departmentContext}`
    )
  ) {
    score += 10;
  }
  if (
    params.location &&
    params.location !== "Unspecified" &&
    params.association.toLowerCase().includes(params.location.toLowerCase())
  ) {
    score += 5;
  }

  return Math.min(100, score);
}

function classifyRecruiterRole(
  designation: string,
  isDirectPoster: boolean
): LinkedInDiscoveredRecruiter["relevanceLabel"] {
  if (isDirectPoster) return "Direct Job Poster";
  if (/\b(manager|lead|head|director|vp)\b/i.test(designation)) {
    return "Company Recruiting Lead";
  }
  if (RECRUITING_TITLE_REGEX.test(designation)) {
    return "Technical / HR Recruiter";
  }
  return "Hiring Team Contact";
}

function parseRecruitersFromHtml(
  html: string,
  sourceUrl: string,
  company: string,
  roleTitle: string,
  location: string
): LinkedInDiscoveredRecruiter[] {
  const results: LinkedInDiscoveredRecruiter[] = [];
  const checkedAt = new Date().toISOString();

  // Match links to linkedin.com/in/ near recruiting/hiring role text on official team/careers pages
  const liRegex =
    /(?:^|[\s"'<>])(https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[a-zA-Z0-9\-_%]+\/?)/gi;
  let match: RegExpExecArray | null;

  while ((match = liRegex.exec(html)) !== null) {
    const profileUrl = match[1].replace(/\/$/, "");
    const windowStart = Math.max(0, match.index - 220);
    const windowEnd = Math.min(html.length, match.index + 240);
    const snippet = stripHtmlToText(html.slice(windowStart, windowEnd));

    if (!RECRUITING_TITLE_REGEX.test(snippet)) {
      continue;
    }

    const nameMatch = snippet.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/);
    const roleMatch = snippet.match(RECRUITING_TITLE_REGEX);
    const designation = roleMatch?.[0]?.trim() || "Recruiting / Hiring Contact";
    const name =
      nameMatch?.[1] && !RECRUITING_TITLE_REGEX.test(nameMatch[1])
        ? nameMatch[1].trim()
        : profileUrl.split("/in/")[1]?.replace(/-\d+$/, "").replace(/-/g, " ") ||
          "Recruiting Contact";

    results.push({
      id: `rec-web-${Buffer.from(profileUrl).toString("base64url").slice(0, 12)}`,
      name,
      designation,
      company,
      linkedinProfileUrl: profileUrl,
      associationWithVacancy: `Listed with recruiting designation on official ${company} page`,
      relevanceScore: computeRecruiterRelevanceScore({
        company,
        title: roleTitle,
        location,
        designation,
        association: snippet,
        isDirectPoster: false,
        departmentContext: snippet,
      }),
      relevanceLabel: classifyRecruiterRole(designation, false),
      evidenceSource: "Official company website metadata",
      evidenceSourceUrl: sourceUrl,
      checkedAt,
    });
  }

  return results;
}

async function searchRecruitersViaConfiguredApi(params: {
  company: string;
  roleTitle: string;
  location: string;
}): Promise<{
  contacts: LinkedInDiscoveredRecruiter[];
  sourceEntry: {
    label: string;
    url: string;
    status: "checked" | "restricted" | "unavailable";
    note: string;
  };
}> {
  const serpApiKey = process.env.SERPAPI_API_KEY?.trim();
  const googleKey = process.env.GOOGLE_CSE_API_KEY?.trim();
  const googleCx = process.env.GOOGLE_CSE_CX?.trim();
  const checkedAt = new Date().toISOString();

  if (!serpApiKey && !(googleKey && googleCx)) {
    return {
      contacts: [],
      sourceEntry: {
        label: "Public Recruiter Index Search (Optional API)",
        url: "https://www.linkedin.com",
        status: "unavailable",
        note: "Optional search API not configured (set SERPAPI_API_KEY or GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX in .env to query public LinkedIn recruiter profiles without scraping).",
      },
    };
  }

  const cityCue =
    params.location && params.location !== "Unspecified"
      ? ` "${params.location.split(",")[0].trim()}"`
      : "";
  const query = `site:linkedin.com/in "${params.company}" ("Technical Recruiter" OR "Talent Acquisition" OR "HR Business Partner" OR "Recruitment Manager" OR "Hiring Manager")${cityCue}`;

  try {
    const items: Array<{ title: string; link: string; snippet: string }> = [];

    if (serpApiKey) {
      const url = `https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(
        query
      )}&num=6&api_key=${encodeURIComponent(serpApiKey)}`;
      const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 7000);
      if (res.ok) {
        const json = (await res.json()) as {
          organic_results?: Array<{ title?: string; link?: string; snippet?: string }>;
        };
        for (const r of json.organic_results ?? []) {
          if (r.link && /linkedin\.com\/in\//i.test(r.link)) {
            items.push({
              title: r.title || "",
              link: r.link,
              snippet: r.snippet || "",
            });
          }
        }
      }
    } else if (googleKey && googleCx) {
      const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(
        googleKey
      )}&cx=${encodeURIComponent(googleCx)}&q=${encodeURIComponent(query)}&num=6`;
      const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } }, 7000);
      if (res.ok) {
        const json = (await res.json()) as {
          items?: Array<{ title?: string; link?: string; snippet?: string }>;
        };
        for (const r of json.items ?? []) {
          if (r.link && /linkedin\.com\/in\//i.test(r.link)) {
            items.push({
              title: r.title || "",
              link: r.link,
              snippet: r.snippet || "",
            });
          }
        }
      }
    }

    const contacts: LinkedInDiscoveredRecruiter[] = [];
    const companyWord = params.company.toLowerCase().split(/\s+/)[0] || "";

    for (const item of items) {
      const combined = `${item.title} ${item.snippet}`;
      const mentionsCompany =
        companyWord.length >= 2 && combined.toLowerCase().includes(companyWord);
      const roleMatch = combined.match(RECRUITING_TITLE_REGEX);
      // Strictly reject unrelated employees who do not hold recruiting/hiring roles at this company
      if (!mentionsCompany || !roleMatch) continue;

      const cleanName = item.title
        .split(/\s*[|\-–—]\s*/)[0]
        ?.replace(/\s*\|\s*LinkedIn.*$/i, "")
        .trim();
      const designation =
        item.title.split(/\s*[|\-–—]\s*/)[1]?.trim() || roleMatch[0].trim();

      if (!cleanName || cleanName.length < 3) continue;

      contacts.push({
        id: `rec-idx-${Buffer.from(item.link).toString("base64url").slice(0, 12)}`,
        name: cleanName,
        designation,
        company: params.company,
        linkedinProfileUrl: item.link,
        associationWithVacancy: `Indexed public profile associating ${designation} role with ${params.company}`,
        relevanceScore: computeRecruiterRelevanceScore({
          company: params.company,
          title: params.roleTitle,
          location: params.location,
          designation,
          association: combined,
          isDirectPoster: false,
          departmentContext: combined,
        }),
        relevanceLabel: classifyRecruiterRole(designation, false),
        evidenceSource: "Public search index (LinkedIn profile)",
        evidenceSourceUrl: item.link,
        checkedAt,
      });
    }

    return {
      contacts,
      sourceEntry: {
        label: "Public Recruiter Index Search",
        url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
        status: "checked",
        note: `Checked public search index: ${contacts.length} role-relevant recruiting contact(s) matched.`,
      },
    };
  } catch {
    return {
      contacts: [],
      sourceEntry: {
        label: "Public Recruiter Index Search",
        url: "https://www.linkedin.com",
        status: "unavailable",
        note: "Configured search API request failed or timed out.",
      },
    };
  }
}

/**
 * 3-Stage Recruiter Discovery Engine:
 * 1) Direct LinkedIn job poster metadata / poster hints
 * 2) Permitted public official company career/team pages & optional public search index
 * 3) Strict relevance scoring excluding unrelated employees
 */
export async function discoverRelevantLinkedInRecruiters(
  extracted: ExtractedLinkedInJob,
  companyIntel: CompanyIntelligenceReport
): Promise<{
  recruiters: LinkedInDiscoveredRecruiter[];
  recruiterDiscoveryNote: string;
  checkedSources: Array<{
    label: string;
    url: string;
    status: "checked" | "restricted" | "unavailable";
    note: string;
  }>;
}> {
  const checkedAt = new Date().toISOString();
  const candidates: LinkedInDiscoveredRecruiter[] = [];
  const checkedSources: Array<{
    label: string;
    url: string;
    status: "checked" | "restricted" | "unavailable";
    note: string;
  }> = [];

  // Stage 1: Direct job poster from extracted LinkedIn metadata or user input
  if (extracted.jobPoster?.name) {
    candidates.push({
      id: "rec-poster-1",
      name: extracted.jobPoster.name,
      designation: extracted.jobPoster.designation || "Job Poster / Recruiter",
      company: companyIntel.officialName,
      linkedinProfileUrl: extracted.jobPoster.linkedinProfileUrl,
      associationWithVacancy: "Identified directly from LinkedIn job posting",
      relevanceScore: computeRecruiterRelevanceScore({
        company: companyIntel.officialName,
        title: extracted.title,
        location: extracted.location,
        designation: extracted.jobPoster.designation || "Recruiter",
        association: extracted.jobPoster.sourceNote,
        isDirectPoster: true,
        departmentContext: extracted.title,
      }),
      relevanceLabel: "Direct Job Poster",
      evidenceSource: extracted.jobPoster.sourceNote,
      evidenceSourceUrl: extracted.canonicalLinkedinUrl,
      checkedAt,
    });
  }

  checkedSources.push({
    label: "LinkedIn Job Poster Metadata",
    url: extracted.canonicalLinkedinUrl,
    status: extracted.jobPoster?.name ? "checked" : "restricted",
    note: extracted.jobPoster?.name
      ? `Identified job poster (${extracted.jobPoster.name}).`
      : "LinkedIn job poster profile was not publicly exposed on this page without sign-in.",
  });

  // Stage 2A: Official company careers / team / about pages
  if (
    companyIntel.officialWebsite &&
    companyIntel.officialName !== "Unverified Employer"
  ) {
    try {
      const origin = new URL(companyIntel.officialWebsite).origin;
      const pagesToScan = Array.from(
        new Set([
          companyIntel.officialWebsite,
          ...GENERIC_TEAM_PATHS.slice(0, 3).map((p) => `${origin}${p}`),
        ])
      );
      let foundOnSite = 0;

      for (const pageUrl of pagesToScan) {
        try {
          await assertSafePublicUrl(pageUrl);
          const res = await fetchWithTimeout(
            pageUrl,
            { headers: { Accept: "text/html" } },
            4500
          );
          if (res.ok) {
            const html = await res.text();
            const parsed = parseRecruitersFromHtml(
              html,
              pageUrl,
              companyIntel.officialName,
              extracted.title,
              extracted.location
            );
            foundOnSite += parsed.length;
            candidates.push(...parsed);
          }
        } catch {
          // ignore per-page timeouts
        }
      }

      checkedSources.push({
        label: `Official Website (${companyIntel.officialDomain || origin})`,
        url: companyIntel.officialWebsite,
        status: "checked",
        note:
          foundOnSite > 0
            ? `Found ${foundOnSite} recruiting contact reference(s) on official company pages.`
            : "Scanned official company pages; no public recruiter directory profiles were listed.",
      });
    } catch {
      // ignore invalid website origin
    }
  }

  // Stage 2B: Optional configured public index search (never fakes contacts when unconfigured)
  if (companyIntel.officialName !== "Unverified Employer") {
    const searchRes = await searchRecruitersViaConfiguredApi({
      company: companyIntel.officialName,
      roleTitle: extracted.title,
      location: extracted.location,
    });
    candidates.push(...searchRes.contacts);
    checkedSources.push(searchRes.sourceEntry);
  }

  // Stage 3: Deduplicate, filter >= 45 relevance threshold, sort highest relevance first
  const dedupedMap = new Map<string, LinkedInDiscoveredRecruiter>();
  for (const c of candidates) {
    const key =
      c.linkedinProfileUrl.toLowerCase() ||
      `${c.name.toLowerCase()}::${c.company.toLowerCase()}`;
    const existing = dedupedMap.get(key);
    if (!existing || c.relevanceScore > existing.relevanceScore) {
      dedupedMap.set(key, c);
    }
  }

  const ranked = Array.from(dedupedMap.values())
    .filter((c) => c.relevanceScore >= 40)
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 4);

  const recruiterDiscoveryNote =
    ranked.length > 0
      ? `Identified ${ranked.length} vacancy-relevant recruiting/hiring contact(s) ranked by company, department, and role evidence.`
      : `LinkedIn does not expose employee/recruiter directories without authentication, and ${companyIntel.officialName}'s accessible public pages did not publish specific recruiter profiles for this role. Apply directly via the official portal or paste the job poster's name if visible when signed in.`;

  return {
    recruiters: ranked,
    recruiterDiscoveryNote,
    checkedSources,
  };
}
