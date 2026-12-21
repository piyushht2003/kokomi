import { prisma } from "@/lib/db";
import {
  KNOWN_OFFICIAL_EMPLOYER_DOMAINS,
  upsertCompanyTrustRecord,
} from "@/lib/discovery/company-trust";
import { normalizeCompanyName, normalizeJobTitle } from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import { assessJobLegitimacy } from "@/lib/discovery/verification";
import type { ExtractedLinkedInJob } from "@/lib/linkedin/job-extractor";
import { assertSafePublicUrl } from "@/lib/linkedin/url-validator";
import type {
  CompanyIntelligenceReport,
  CompanyReviewSourceEvidence,
  LinkedInVacancyClassification,
} from "@/types/kokomi";

const AUTHORIZED_ATS_HOSTS = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "myworkdayjobs.com",
  "icims.com",
  "smartrecruiters.com",
  "amazon.jobs",
];

function extractHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function hostMatches(host: string, allowed: string): boolean {
  return host === allowed || host.endsWith(`.${allowed}`);
}

function titleMatchesLoose(a: string, b: string): boolean {
  const normA = normalizeJobTitle(a);
  const normB = normalizeJobTitle(b);
  if (!normA || !normB) return false;
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) {
    return true;
  }
  const tokensA = new Set(normA.split(" ").filter((w) => w.length >= 3));
  const tokensB = normB.split(" ").filter((w) => w.length >= 3);
  if (tokensA.size === 0 || tokensB.length === 0) return false;
  const overlap = tokensB.filter((t) => tokensA.has(t)).length;
  return overlap >= Math.min(2, tokensA.size, tokensB.length);
}

async function fetchCompanySiteIdentity(websiteUrl: string): Promise<{
  officialWebsite: string;
  linkedinCompanyUrl: string;
  headquarters: string;
  industry: string;
  companySize: string;
  careerUrl: string;
  sourceUrl: string;
}> {
  const result = {
    officialWebsite: websiteUrl,
    linkedinCompanyUrl: "",
    headquarters: "",
    industry: "",
    companySize: "",
    careerUrl: "",
    sourceUrl: websiteUrl,
  };

  try {
    await assertSafePublicUrl(websiteUrl);
    const res = await fetchWithTimeout(
      websiteUrl,
      {
        method: "GET",
        headers: { Accept: "text/html,application/xhtml+xml" },
      },
      5500
    );
    if (!res.ok) return result;
    const html = await res.text();
    result.officialWebsite = res.url || websiteUrl;
    result.sourceUrl = result.officialWebsite;

    const liMatch = html.match(
      /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/company\/[a-zA-Z0-9\-_%]+/i
    );
    if (liMatch?.[0]) result.linkedinCompanyUrl = liMatch[0];

    const careerMatch = html.match(
      /href=["']([^"']*(?:careers|jobs)[^"']*)["']/i
    );
    if (careerMatch?.[1]) {
      try {
        result.careerUrl = new URL(
          careerMatch[1],
          result.officialWebsite
        ).toString();
      } catch {
        // ignore relative parse failures
      }
    }

    const scripts = Array.from(
      html.matchAll(
        /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
      )
    );
    for (const s of scripts) {
      try {
        const parsed = JSON.parse(s[1].trim());
        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of list) {
          if (item?.["@type"] === "Organization" || item?.["@type"] === "Corporation") {
            if (!result.industry && typeof item.industry === "string") {
              result.industry = item.industry;
            }
            if (
              !result.companySize &&
              typeof item.numberOfEmployees?.value !== "undefined"
            ) {
              result.companySize = String(item.numberOfEmployees.value);
            }
            if (!result.headquarters && item.address) {
              const addr = item.address;
              result.headquarters = [
                addr.addressLocality,
                addr.addressRegion,
                addr.addressCountry,
              ]
                .filter(Boolean)
                .join(", ");
            }
          }
        }
      } catch {
        // ignore malformed JSON-LD
      }
    }
  } catch {
    // keep baseline result without throwing
  }

  return result;
}

async function fetchPublicReviewEvidence(
  company: string
): Promise<CompanyReviewSourceEvidence[]> {
  const checkedAt = new Date().toISOString();
  const normSlug = encodeURIComponent(company.trim());
  const hyphenSlug = encodeURIComponent(
    company
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );

  const reviewTargets: Array<{ name: string; url: string }> = [
    {
      name: "AmbitionBox",
      url: `https://www.ambitionbox.com/overview/${hyphenSlug}-overview`,
    },
    {
      name: "Glassdoor",
      url: `https://www.glassdoor.com/Search/results.htm?keyword=${normSlug}`,
    },
    {
      name: "Indeed",
      url: `https://www.indeed.com/cmp/${hyphenSlug}`,
    },
  ];

  const evidence: CompanyReviewSourceEvidence[] = [];

  for (const target of reviewTargets) {
    try {
      await assertSafePublicUrl(target.url);
      const res = await fetchWithTimeout(
        target.url,
        {
          method: "GET",
          redirect: "manual",
          headers: { Accept: "text/html" },
        },
        4500
      );

      if (!res.ok) {
        evidence.push({
          sourceName: target.name,
          sourceUrl: target.url,
          rating: null,
          reviewCount: null,
          reviewDate: null,
          checkedAt,
          accessStatus: "restricted",
          sentimentSummary: `Automated HTTP access returned status ${res.status}; open source directly to view employee reviews.`,
          concerns: [],
        });
        continue;
      }

      const html = await res.text();
      if (/captcha|turnstile|cloudflare|access denied/i.test(html.slice(0, 8000))) {
        evidence.push({
          sourceName: target.name,
          sourceUrl: target.url,
          rating: null,
          reviewCount: null,
          reviewDate: null,
          checkedAt,
          accessStatus: "restricted",
          sentimentSummary:
            "Anti-bot verification prevented automated retrieval (KOKOMI never bypasses CAPTCHAs).",
          concerns: [],
        });
        continue;
      }

      const ratingMatch = html.match(
        /"ratingValue"\s*:\s*"?([0-9.]+)"?[\s\S]{0,200}?"(?:ratingCount|reviewCount)"\s*:\s*"?([0-9,]+)"?/i
      );
      if (ratingMatch?.[1]) {
        evidence.push({
          sourceName: target.name,
          sourceUrl: target.url,
          rating: `${ratingMatch[1]}/5`,
          reviewCount: ratingMatch[2] || null,
          reviewDate: checkedAt.slice(0, 10),
          checkedAt,
          accessStatus: "retrieved",
          sentimentSummary: `Public structured rating ${ratingMatch[1]}/5 (${ratingMatch[2] || "count unstated"} reviews).`,
          concerns: [],
        });
      } else {
        evidence.push({
          sourceName: target.name,
          sourceUrl: target.url,
          rating: null,
          reviewCount: null,
          reviewDate: null,
          checkedAt,
          accessStatus: "unavailable",
          sentimentSummary:
            "Public page did not expose structured review scores.",
          concerns: [],
        });
      }
    } catch {
      evidence.push({
        sourceName: target.name,
        sourceUrl: target.url,
        rating: null,
        reviewCount: null,
        reviewDate: null,
        checkedAt,
        accessStatus: "unavailable",
        sentimentSummary: "Source unavailable or timed out during check.",
        concerns: [],
      });
    }
  }

  // Permitted public API check: Hacker News discussions mentioning employer & workplace/scams
  if (company && company !== "Unverified Employer") {
    try {
      const hnUrl = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
        company
      )}&tags=story&hitsPerPage=3`;
      const res = await fetchWithTimeout(hnUrl, { headers: { Accept: "application/json" } }, 4500);
      if (res.ok) {
        const data = (await res.json()) as {
          hits?: Array<{
            objectID?: string;
            title?: string;
            created_at?: string;
            num_comments?: number;
          }>;
        };
        const relevantHits = (data.hits ?? []).filter((h) =>
          (h.title || "").toLowerCase().includes(company.toLowerCase().split(" ")[0] || "")
        );
        if (relevantHits.length > 0) {
          const top = relevantHits[0];
          const scamMention = relevantHits.some((h) =>
            /\b(scam|fraud|layoff|unpaid|salary delay)\b/i.test(h.title || "")
          );
          evidence.push({
            sourceName: "Hacker News Discussions",
            sourceUrl: `https://news.ycombinator.com/item?id=${top.objectID || ""}`,
            rating: null,
            reviewCount:
              typeof top.num_comments === "number"
                ? `${top.num_comments} comments`
                : null,
            reviewDate: top.created_at ? top.created_at.slice(0, 10) : null,
            checkedAt,
            accessStatus: "retrieved",
            sentimentSummary: `Public thread: "${(top.title || "").slice(0, 100)}"`,
            concerns: scamMention
              ? ["Public community discussion references layoffs, pay, or hiring concerns — review manually."]
              : [],
          });
        }
      }
    } catch {
      // ignore optional discussion API errors
    }
  }

  return evidence;
}

async function checkOfficialCareerMatch(params: {
  company: string;
  title: string;
  atsProvider?: string;
  atsBoardToken?: string;
}): Promise<{ matched: boolean | null; matchUrl: string; detail: string }> {
  const provider = params.atsProvider || "";
  const token = params.atsBoardToken || "";

  // 1. Check existing synced vacancies in KOKOMI database for this employer first
  const normCo = normalizeCompanyName(params.company);
  if (normCo) {
    const existingVerified = await prisma.discoveredJob.findMany({
      where: {
        normalizedCompany: normCo,
        verificationStatus: "VERIFIED",
        isActive: true,
      },
      take: 25,
    });
    const matchedDb = existingVerified.find((j) =>
      titleMatchesLoose(j.title, params.title)
    );
    if (matchedDb) {
      return {
        matched: true,
        matchUrl: matchedDb.officialApplicationUrl || matchedDb.companyCareerUrl,
        detail: `Matched active verified opening "${matchedDb.title}" on official employer feed.`,
      };
    }
  }

  // 2. Live official ATS API cross-check when board token exists
  if (provider === "greenhouse" && token) {
    try {
      const res = await fetchWithTimeout(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs`,
        { headers: { Accept: "application/json" } },
        6000
      );
      if (res.ok) {
        const json = (await res.json()) as {
          jobs?: Array<{ title?: string; absolute_url?: string }>;
        };
        const hit = (json.jobs ?? []).find(
          (j) => j.title && titleMatchesLoose(j.title, params.title)
        );
        if (hit) {
          return {
            matched: true,
            matchUrl: hit.absolute_url || "",
            detail: `Confirmed live on ${params.company}'s official Greenhouse board ("${hit.title}").`,
          };
        }
        return {
          matched: false,
          matchUrl: `https://boards.greenhouse.io/${token}`,
          detail: `Role title was not found among ${json.jobs?.length ?? 0} current postings on ${params.company}'s official Greenhouse board.`,
        };
      }
    } catch {
      // fall through
    }
  }

  if (provider === "lever" && token) {
    try {
      const res = await fetchWithTimeout(
        `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`,
        { headers: { Accept: "application/json" } },
        6000
      );
      if (res.ok) {
        const jobs = (await res.json()) as Array<{
          text?: string;
          hostedUrl?: string;
        }>;
        const hit = jobs.find(
          (j) => j.text && titleMatchesLoose(j.text, params.title)
        );
        if (hit) {
          return {
            matched: true,
            matchUrl: hit.hostedUrl || "",
            detail: `Confirmed live on ${params.company}'s official Lever board ("${hit.text}").`,
          };
        }
        return {
          matched: false,
          matchUrl: `https://jobs.lever.co/${token}`,
          detail: `Role title was not found among ${jobs.length} active postings on ${params.company}'s Lever board.`,
        };
      }
    } catch {
      // fall through
    }
  }

  if (provider === "ashby" && token) {
    try {
      const res = await fetchWithTimeout(
        `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`,
        { headers: { Accept: "application/json" } },
        6000
      );
      if (res.ok) {
        const json = (await res.json()) as {
          jobs?: Array<{ title?: string; jobUrl?: string }>;
        };
        const hit = (json.jobs ?? []).find(
          (j) => j.title && titleMatchesLoose(j.title, params.title)
        );
        if (hit) {
          return {
            matched: true,
            matchUrl: hit.jobUrl || "",
            detail: `Confirmed live on ${params.company}'s official Ashby board ("${hit.title}").`,
          };
        }
        return {
          matched: false,
          matchUrl: `https://jobs.ashbyhq.com/${token}`,
          detail: `Role title was not found among active postings on ${params.company}'s Ashby board.`,
        };
      }
    } catch {
      // fall through
    }
  }

  return {
    matched: null,
    matchUrl: "",
    detail: "No public ATS feed is mapped for this employer to cross-check live vacancy index automatically.",
  };
}

/**
 * Researches independent company identity, public review availability, and
 * whether the specific LinkedIn vacancy can be independently verified.
 */
export async function assessCompanyAndVacancyIntelligence(
  extracted: ExtractedLinkedInJob
): Promise<CompanyIntelligenceReport> {
  const checkedAt = new Date().toISOString();
  const companyName = extracted.company || "Unverified Employer";
  const normCo = normalizeCompanyName(companyName);

  const watchlistHit = normCo
    ? await prisma.watchlistCompany.findFirst({
        where: {
          OR: [
            { slug: normCo.replace(/\s+/g, "-") },
            { name: { equals: companyName } },
          ],
        },
      })
    : null;

  const known = KNOWN_OFFICIAL_EMPLOYER_DOMAINS.find((k) =>
    k.companyCue.test(companyName)
  );

  const applyHost = extractHost(extracted.officialApplicationUrl);
  const extractedWebsiteHost = extractHost(extracted.companyOfficialWebsite);

  let officialDomain =
    known?.primaryDomain ||
    (watchlistHit?.careerUrl ? extractHost(watchlistHit.careerUrl) : "") ||
    extractedWebsiteHost ||
    (applyHost && !AUTHORIZED_ATS_HOSTS.some((d) => hostMatches(applyHost, d))
      ? applyHost
      : "");

  // Normalize career subdomains like amazon.jobs -> amazon.com website if applicable
  const initialWebsite =
    extracted.companyOfficialWebsite ||
    watchlistHit?.careerUrl ||
    (officialDomain ? `https://${officialDomain}` : "");

  const siteMeta =
    initialWebsite && companyName !== "Unverified Employer"
      ? await fetchCompanySiteIdentity(initialWebsite)
      : {
          officialWebsite: "",
          linkedinCompanyUrl: "",
          headquarters: "",
          industry: "",
          companySize: "",
          careerUrl: "",
          sourceUrl: "",
        };

  if (!officialDomain && siteMeta.officialWebsite) {
    officialDomain = extractHost(siteMeta.officialWebsite);
  }

  const officialCareerUrl =
    watchlistHit?.careerUrl || siteMeta.careerUrl || siteMeta.officialWebsite;

  // Check Wikipedia public summary ONLY when industry/HQ missing (explicitly attributed)
  let wikipediaIndustry = "";
  if (companyName !== "Unverified Employer" && (!siteMeta.industry || !siteMeta.headquarters)) {
    try {
      const wikiRes = await fetchWithTimeout(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          companyName.trim()
        )}`,
        { headers: { Accept: "application/json" } },
        3500
      );
      if (wikiRes.ok) {
        const wiki = (await wikiRes.json()) as {
          description?: string;
          type?: string;
        };
        if (wiki.type === "standard" && wiki.description) {
          wikipediaIndustry = `${wiki.description} (source: wikipedia.org)`;
        }
      }
    } catch {
      // ignore optional summary fetch
    }
  }

  // Review evidence & fraud assessment
  const [reviewSources, careerCheck] = await Promise.all([
    companyName !== "Unverified Employer"
      ? fetchPublicReviewEvidence(companyName)
      : Promise.resolve([]),
    companyName !== "Unverified Employer"
      ? checkOfficialCareerMatch({
          company: companyName,
          title: extracted.title,
          atsProvider: watchlistHit?.atsProvider,
          atsBoardToken: watchlistHit?.atsBoardToken,
        })
      : Promise.resolve({
          matched: null,
          matchUrl: "",
          detail: "Company could not be identified to check official careers pages.",
        }),
  ]);

  const rawLegitimacy = assessJobLegitimacy({
    externalId: `li-${extracted.linkedinJobId}`,
    platform: "linkedin",
    title: extracted.title,
    company: companyName,
    description: extracted.description,
    location: extracted.location,
    workArrangement: extracted.workArrangement,
    employmentType: extracted.employmentType,
    salary: extracted.salary,
    originalAnnouncementUrl: extracted.originalLinkedinUrl,
    officialApplicationUrl:
      careerCheck.matchUrl || extracted.officialApplicationUrl || "",
    companyCareerUrl: officialCareerUrl,
    isOfficialAts:
      Boolean(careerCheck.matched) ||
      Boolean(
        applyHost && AUTHORIZED_ATS_HOSTS.some((d) => hostMatches(applyHost, d))
      ),
    isOfficialCareerSite:
      Boolean(careerCheck.matched) ||
      Boolean(officialDomain && applyHost && hostMatches(applyHost, officialDomain)),
  });

  const scamWarnings = [
    ...rawLegitimacy.fraudSignals,
    ...reviewSources.flatMap((r) => r.concerns),
  ];

  // Live check of external official apply URL if present
  let appUrlVerifiedHttp = false;
  let applicationUrlStatus = "No external application URL disclosed on LinkedIn.";
  const candidateAppUrl = careerCheck.matchUrl || extracted.officialApplicationUrl;
  if (candidateAppUrl) {
    try {
      await assertSafePublicUrl(candidateAppUrl);
      const appHostCheck = extractHost(candidateAppUrl);
      const isExpectedHost =
        Boolean(officialDomain && hostMatches(appHostCheck, officialDomain)) ||
        AUTHORIZED_ATS_HOSTS.some((d) => hostMatches(appHostCheck, d));
      const headRes = await fetchWithTimeout(
        candidateAppUrl,
        { method: "GET", redirect: "follow" },
        5000
      );
      appUrlVerifiedHttp = headRes.ok && isExpectedHost;
      applicationUrlStatus = headRes.ok
        ? isExpectedHost
          ? `Verified live official/ATS destination (${appHostCheck}, HTTP ${headRes.status}).`
          : `External destination (${appHostCheck}, HTTP ${headRes.status}) does not match verified corporate domain (${officialDomain || "unknown"}).`
        : `Application destination returned HTTP ${headRes.status}.`;
    } catch {
      applicationUrlStatus = `Could not reach external application URL (${extractHost(candidateAppUrl)}).`;
    }
  }

  let vacancyClassification: LinkedInVacancyClassification;
  if (rawLegitimacy.status === "SUSPICIOUS" || extracted.isExpiredOrDeleted) {
    vacancyClassification = "Excluded due to serious risk";
  } else if (careerCheck.matched === true || appUrlVerifiedHttp) {
    vacancyClassification = "Verified";
  } else {
    vacancyClassification = "Needs further verification";
  }

  const domainVerified = Boolean(
    known ||
      (officialDomain && siteMeta.officialWebsite) ||
      watchlistHit?.careerUrl
  );

  const verificationChecks: CompanyIntelligenceReport["verificationChecks"] = [
    {
      check: "Company identity & official domain",
      status: domainVerified ? "passed" : "warning",
      detail: domainVerified
        ? `Associated with ${officialDomain}${watchlistHit ? " (tracked watchlist employer)" : ""}.`
        : "Employer domain could not be verified automatically.",
    },
    {
      check: "Official career / ATS posting check",
      status:
        careerCheck.matched === true
          ? "passed"
          : careerCheck.matched === false
            ? "warning"
            : "restricted",
      detail: careerCheck.detail,
    },
    {
      check: "Application destination check",
      status: appUrlVerifiedHttp
        ? "passed"
        : candidateAppUrl
          ? "warning"
          : "restricted",
      detail: applicationUrlStatus,
    },
    {
      check: "Fraud, fee & impersonation scan",
      status: rawLegitimacy.fraudSignals.length > 0 ? "failed" : "passed",
      detail:
        rawLegitimacy.fraudSignals.length > 0
          ? rawLegitimacy.fraudSignals.join("; ")
          : "No fee, payment, consumer-email, or domain spoofing cues detected.",
    },
  ];

  // Sync CompanyTrust record cleanly with retrieved evidence
  await upsertCompanyTrustRecord({
    companyName,
    officialApplicationUrl: candidateAppUrl,
    companyCareerUrl: officialCareerUrl,
    isOfficialAts: Boolean(careerCheck.matched),
    isOfficialCareerSite: Boolean(officialDomain),
    fraudSignals: rawLegitimacy.fraudSignals,
  }).catch(() => {});

  const retrievedCount = reviewSources.filter(
    (r) => r.accessStatus === "retrieved"
  ).length;
  const overallSentimentNote =
    retrievedCount > 0
      ? `Retrieved ${retrievedCount} accessible public review/discussion source(s). Restricted review portals are left unrated rather than assumed positive.`
      : "External review platforms (Glassdoor, AmbitionBox, Indeed) restricted automated retrieval without solving anti-bot gates. Missing reviews are never treated as positive.";

  return {
    officialName: companyName,
    officialWebsite: siteMeta.officialWebsite || initialWebsite,
    officialDomain,
    domainVerified,
    linkedinCompanyUrl:
      extracted.companyLinkedinUrl || siteMeta.linkedinCompanyUrl,
    headquarters: siteMeta.headquarters || "Not publicly stated on fetched metadata",
    operatingLocations: extracted.location && extracted.location !== "Unspecified"
      ? [extracted.location]
      : [],
    industry:
      siteMeta.industry ||
      wikipediaIndustry ||
      "Not stated in accessible metadata",
    companySize: siteMeta.companySize || "Not stated in accessible metadata",
    identitySourceUrl: siteMeta.sourceUrl || initialWebsite,
    identityCheckedAt: checkedAt,
    reputationStatus:
      scamWarnings.length > 0
        ? "caution"
        : domainVerified
          ? "verified_domain"
          : "unverified",
    overallSentimentNote,
    reviewSources,
    scamWarnings,
    vacancyClassification,
    appearsOnOfficialCareers: careerCheck.matched,
    officialCareerMatchUrl: careerCheck.matchUrl,
    applicationUrlStatus,
    recruiterAssociationVerified: Boolean(extracted.jobPoster?.name),
    consistencyNotes: extracted.isExpiredOrDeleted
      ? "Posting shows deleted/expired status indicators."
      : careerCheck.matched === true
        ? "LinkedIn details align with an open role on the employer's official ATS/career portal."
        : "LinkedIn description parsed; confirm directly on the employer's official careers page.",
    jobStatus: extracted.isExpiredOrDeleted
      ? "closed_or_expired"
      : careerCheck.matched === true
        ? "open"
        : "unconfirmed",
    verificationChecks,
    checkedAt,
  };
}
