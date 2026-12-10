import { prisma } from "@/lib/db";
import { normalizeCompanyName } from "@/lib/discovery/extractors";
import type { CompanyTrustInfo, CompanyTrustReviewSource } from "@/types/kokomi";

export const KNOWN_OFFICIAL_EMPLOYER_DOMAINS: Array<{
  companyCue: RegExp;
  primaryDomain: string;
  allowedDomains: string[];
}> = [
  {
    companyCue: /\btcs\b|tata consultancy/i,
    primaryDomain: "tcs.com",
    allowedDomains: ["tcs.com", "tcsionhub.in", "ibegin.tcs.com"],
  },
  {
    companyCue: /\baccenture\b/i,
    primaryDomain: "accenture.com",
    allowedDomains: ["accenture.com"],
  },
  {
    companyCue: /\binfosys\b/i,
    primaryDomain: "infosys.com",
    allowedDomains: ["infosys.com"],
  },
  {
    companyCue: /\bwipro\b/i,
    primaryDomain: "wipro.com",
    allowedDomains: ["wipro.com"],
  },
  {
    companyCue: /\bcognizant\b/i,
    primaryDomain: "cognizant.com",
    allowedDomains: ["cognizant.com"],
  },
  {
    companyCue: /\bcapgemini\b/i,
    primaryDomain: "capgemini.com",
    allowedDomains: ["capgemini.com"],
  },
  {
    companyCue: /\bhcltech\b|\bhcl\b/i,
    primaryDomain: "hcltech.com",
    allowedDomains: ["hcltech.com"],
  },
  {
    companyCue: /\bibm\b/i,
    primaryDomain: "ibm.com",
    allowedDomains: ["ibm.com"],
  },
  {
    companyCue: /\bdeloitte\b/i,
    primaryDomain: "deloitte.com",
    allowedDomains: ["deloitte.com"],
  },
  {
    companyCue: /\btech mahindra\b/i,
    primaryDomain: "techmahindra.com",
    allowedDomains: ["techmahindra.com"],
  },
  {
    companyCue: /\bamazon\b/i,
    primaryDomain: "amazon.jobs",
    allowedDomains: ["amazon.jobs", "amazon.com"],
  },
  {
    companyCue: /\bmicrosoft\b/i,
    primaryDomain: "microsoft.com",
    allowedDomains: ["microsoft.com"],
  },
  {
    companyCue: /\bgoogle\b/i,
    primaryDomain: "google.com",
    allowedDomains: ["google.com", "careers.google.com"],
  },
  {
    companyCue: /\brubrik\b/i,
    primaryDomain: "rubrik.com",
    allowedDomains: ["rubrik.com", "greenhouse.io"],
  },
  {
    companyCue: /\batlan\b/i,
    primaryDomain: "atlan.com",
    allowedDomains: ["atlan.com", "ashbyhq.com"],
  },
  {
    companyCue: /\bcoinbase\b/i,
    primaryDomain: "coinbase.com",
    allowedDomains: ["coinbase.com", "greenhouse.io"],
  },
  {
    companyCue: /\bstripe\b/i,
    primaryDomain: "stripe.com",
    allowedDomains: ["stripe.com", "greenhouse.io"],
  },
  {
    companyCue: /\bvercel\b/i,
    primaryDomain: "vercel.com",
    allowedDomains: ["vercel.com", "greenhouse.io"],
  },
  {
    companyCue: /\blinear\b/i,
    primaryDomain: "linear.app",
    allowedDomains: ["linear.app", "ashbyhq.com"],
  },
  {
    companyCue: /\bpalantir\b/i,
    primaryDomain: "palantir.com",
    allowedDomains: ["palantir.com", "lever.co"],
  },
];

const AUTHORIZED_ATS_DOMAINS = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "myworkdayjobs.com",
  "icims.com",
  "smartrecruiters.com",
  "amazon.jobs",
];

function extractHost(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function hostMatches(host: string, allowed: string): boolean {
  return host === allowed || host.endsWith(`.${allowed}`);
}

export function hydrateCompanyTrust(
  row: Awaited<ReturnType<typeof prisma.companyTrust.findMany>>[number]
): CompanyTrustInfo {
  let fraudSignals: string[] = [];
  let reviewSources: CompanyTrustReviewSource[] = [];
  try {
    const parsedFraud = JSON.parse(row.fraudSignalsJson);
    if (Array.isArray(parsedFraud)) fraudSignals = parsedFraud;
  } catch {
    fraudSignals = [];
  }
  try {
    const parsedReviews = JSON.parse(row.reviewSourcesJson);
    if (Array.isArray(parsedReviews)) reviewSources = parsedReviews;
  } catch {
    reviewSources = [];
  }

  return {
    id: row.id,
    companyName: row.companyName,
    normalizedCompany: row.normalizedCompany,
    officialDomain: row.officialDomain,
    domainVerified: row.domainVerified,
    reputationStatus:
      (row.reputationStatus as CompanyTrustInfo["reputationStatus"]) || "unverified",
    identityNotes: row.identityNotes,
    fraudSignals,
    reviewSources,
    reviewsStatus:
      (row.reviewsStatus as CompanyTrustInfo["reviewsStatus"]) || "unavailable",
    lastCheckedAt: row.lastCheckedAt.toISOString(),
  };
}

/**
 * Assesses and persists CompanyTrust separately from individual vacancy verification.
 * Never fabricates employee reviews and never treats missing reviews as positive.
 */
export async function upsertCompanyTrustRecord(params: {
  companyName: string;
  officialApplicationUrl?: string;
  companyCareerUrl?: string;
  isOfficialAts?: boolean;
  isOfficialCareerSite?: boolean;
  fraudSignals?: string[];
}): Promise<string> {
  const norm = normalizeCompanyName(params.companyName) || params.companyName.toLowerCase().trim();
  const known = KNOWN_OFFICIAL_EMPLOYER_DOMAINS.find((k) =>
    k.companyCue.test(params.companyName)
  );

  const careerHost = extractHost(params.companyCareerUrl || "");
  const applyHost = extractHost(params.officialApplicationUrl || "");
  const isAuthorizedAts = applyHost
    ? AUTHORIZED_ATS_DOMAINS.some((dom) => hostMatches(applyHost, dom))
    : false;

  let domainVerified = false;
  let officialDomain = known?.primaryDomain || careerHost || "";

  if (known) {
    const applyMatchesKnown =
      applyHost && known.allowedDomains.some((dom) => hostMatches(applyHost, dom));
    const careerMatchesKnown =
      careerHost && known.allowedDomains.some((dom) => hostMatches(careerHost, dom));
    domainVerified = Boolean(applyMatchesKnown || careerMatchesKnown || isAuthorizedAts);
  } else if (careerHost && (params.isOfficialCareerSite || (params.isOfficialAts && isAuthorizedAts))) {
    domainVerified = true;
    officialDomain = careerHost;
  } else if (isAuthorizedAts && applyHost) {
    domainVerified = true;
    officialDomain = careerHost || applyHost;
  }

  const incomingFraud = params.fraudSignals ?? [];
  const reputationStatus: CompanyTrustInfo["reputationStatus"] =
    incomingFraud.length > 0
      ? "caution"
      : domainVerified
        ? "verified_domain"
        : "unverified";

  const identityNotes =
    incomingFraud.length > 0
      ? `Caution signals detected: ${incomingFraud.join("; ")}. Keep separate from vacancy checks and verify independently.`
      : domainVerified
        ? `Employer identity aligned with official domain (${officialDomain || applyHost}). External employee reviews have not been automatically fetched; missing reviews are never treated as positive.`
        : `Official employer domain could not be independently verified from available metadata. Missing reviews or missing verification data are never treated as positive.`;

  const existing = await prisma.companyTrust.findUnique({
    where: { normalizedCompany: norm },
  });

  if (existing) {
    const existingFraud: string[] = (() => {
      try {
        const parsed = JSON.parse(existing.fraudSignalsJson);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    })();
    const mergedFraud = Array.from(new Set([...existingFraud, ...incomingFraud]));
    const nextDomainVerified = existing.domainVerified || domainVerified;
    const nextStatus: CompanyTrustInfo["reputationStatus"] =
      mergedFraud.length > 0
        ? "caution"
        : nextDomainVerified
          ? "verified_domain"
          : "unverified";

    await prisma.companyTrust.update({
      where: { id: existing.id },
      data: {
        officialDomain: existing.officialDomain || officialDomain,
        domainVerified: nextDomainVerified,
        reputationStatus: nextStatus,
        identityNotes:
          nextStatus === "caution"
            ? `Caution signals observed: ${mergedFraud.join("; ")}. Verify employer independently.`
            : identityNotes,
        fraudSignalsJson: JSON.stringify(mergedFraud),
        lastCheckedAt: new Date(),
      },
    });
    return existing.id;
  }

  const created = await prisma.companyTrust.create({
    data: {
      companyName: params.companyName.trim(),
      normalizedCompany: norm,
      officialDomain,
      domainVerified,
      reputationStatus,
      identityNotes,
      fraudSignalsJson: JSON.stringify(incomingFraud),
      reviewSourcesJson: JSON.stringify([]),
      reviewsStatus: "unavailable",
      lastCheckedAt: new Date(),
    },
  });

  return created.id;
}
