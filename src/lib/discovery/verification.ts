import type { RawDiscoveredListing } from "@/lib/discovery/types";
import type { JobLegitimacyStatus } from "@/types/kokomi";

export interface VerificationAssessment {
  status: JobLegitimacyStatus;
  notes: string;
  fraudSignals: string[];
}

const KNOWN_OFFICIAL_DOMAINS: Array<{
  companyCue: RegExp;
  allowedDomains: string[];
}> = [
  { companyCue: /\btcs\b|tata consultancy/i, allowedDomains: ["tcs.com", "tcsionhub.in", "ibegin.tcs.com"] },
  { companyCue: /\baccenture\b/i, allowedDomains: ["accenture.com"] },
  { companyCue: /\binfosys\b/i, allowedDomains: ["infosys.com"] },
  { companyCue: /\bwipro\b/i, allowedDomains: ["wipro.com"] },
  { companyCue: /\bcognizant\b/i, allowedDomains: ["cognizant.com"] },
  { companyCue: /\bcapgemini\b/i, allowedDomains: ["capgemini.com"] },
  { companyCue: /\bhcltech\b|\bhcl\b/i, allowedDomains: ["hcltech.com"] },
  { companyCue: /\bibm\b/i, allowedDomains: ["ibm.com"] },
  { companyCue: /\bdeloitte\b/i, allowedDomains: ["deloitte.com"] },
  { companyCue: /\btech mahindra\b/i, allowedDomains: ["techmahindra.com"] },
  { companyCue: /\bamazon\b/i, allowedDomains: ["amazon.jobs", "amazon.com"] },
  { companyCue: /\bmicrosoft\b/i, allowedDomains: ["microsoft.com"] },
  { companyCue: /\bgoogle\b/i, allowedDomains: ["google.com", "careers.google.com"] },
];

const SHORTENER_DOMAINS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "rb.gy",
  "cutt.ly",
  "shorturl.at",
  "ow.ly",
];

const SUSPICIOUS_PAYMENT_PATTERNS = [
  /\b(?:registration\s+fee|security\s+deposit|pay\s+(?:rs|inr|₹|\$)\s*\d+|refundable\s+deposit|training\s+fee|pay\s+to\s+apply)\b/i,
  /\b(?:whatsapp\s+only|send\s+money|upi\s+id|gpay|paytm\s+fee)\b/i,
];

const FREE_FORM_DOMAINS = [
  "forms.gle",
  "docs.google.com",
  "blogspot.com",
  "wordpress.com",
  "wixsite.com",
  "t.me",
  "chat.whatsapp.com",
];

const AUTHORIZED_ATS_HOSTS = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "myworkdayjobs.com",
  "icims.com",
  "smartrecruiters.com",
  "amazon.jobs",
];

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function hostMatches(host: string, allowed: string): boolean {
  return host === allowed || host.endsWith(`.${allowed}`);
}

/**
 * Evaluates job legitimacy & verification status strictly following Section 6:
 * - Never labels a social post VERIFIED without an official ATS/career listing.
 * - Flags payment/impersonation/suspicious application domain signals.
 */
export function assessJobLegitimacy(
  listing: RawDiscoveredListing
): VerificationAssessment {
  const fraudSignals: string[] = [];
  const text = `${listing.title}\n${listing.description}`;
  const applyUrl = listing.officialApplicationUrl || listing.originalAnnouncementUrl;
  const applyHost = extractHostname(applyUrl);
  const announcementHost = extractHostname(listing.originalAnnouncementUrl);

  // 1. Check payment / fee fraud indicators
  for (const pattern of SUSPICIOUS_PAYMENT_PATTERNS) {
    if (pattern.test(text)) {
      fraudSignals.push(
        "Contains payment, registration fee, or suspicious direct-messaging request"
      );
      break;
    }
  }

  // 2. Check personal email domains in hiring copy
  if (
    /@(?:gmail\.com|yahoo\.com|hotmail\.com|outlook\.com)\b/i.test(text) &&
    !/hackernews|reddit/i.test(listing.platform)
  ) {
    fraudSignals.push(
      "Uses a free consumer email address instead of a verified company domain"
    );
  }

  // 3. Check shorteners or untrusted form domains
  if (applyHost && SHORTENER_DOMAINS.some((d) => hostMatches(applyHost, d))) {
    fraudSignals.push(`Application link uses URL shortener (${applyHost})`);
  }
  if (applyHost && FREE_FORM_DOMAINS.some((d) => hostMatches(applyHost, d))) {
    fraudSignals.push(
      `Application points to third-party form or chat host (${applyHost})`
    );
  }

  // 4. Check known major company impersonation (social posting origin links like linkedin.com/x.com without external apply URL are NOT spoofed apply hosts)
  const knownCompany = KNOWN_OFFICIAL_DOMAINS.find((k) =>
    k.companyCue.test(listing.company)
  );
  const isSocialHost =
    applyHost === "linkedin.com" ||
    applyHost.endsWith(".linkedin.com") ||
    applyHost === "x.com" ||
    applyHost === "twitter.com" ||
    applyHost === "reddit.com" ||
    applyHost === "news.ycombinator.com";
  if (knownCompany && applyHost && !isSocialHost) {
    const isOfficialHost = knownCompany.allowedDomains.some((dom) =>
      hostMatches(applyHost, dom)
    );
    const isAuthorizedAts = AUTHORIZED_ATS_HOSTS.some((dom) =>
      hostMatches(applyHost, dom)
    );
    if (!isOfficialHost && !isAuthorizedAts && !listing.isOfficialAts) {
      fraudSignals.push(
        `Claims ${listing.company} but links to non-official domain (${applyHost})`
      );
    }
  }

  // 5. Check expired deadline if known
  if (listing.expiresAt && listing.expiresAt.getTime() < Date.now()) {
    fraudSignals.push("Listing application deadline has already passed");
  }

  if (fraudSignals.length > 0) {
    const isSevere =
      fraudSignals.some(
        (s) =>
          s.includes("payment") ||
          s.includes("non-official domain") ||
          s.includes("consumer email")
      ) || fraudSignals.length >= 2;

    if (isSevere) {
      return {
        status: "SUSPICIOUS",
        notes: fraudSignals.join("; ") + ".",
        fraudSignals,
      };
    }
  }

  // Social posts are NEVER labeled VERIFIED solely on social account basis
  const isSocial =
    listing.platform === "x" ||
    listing.platform === "linkedin" ||
    listing.platform === "reddit" ||
    listing.platform === "hackernews" ||
    listing.platform === "manual";

  if (!isSocial && (listing.isOfficialAts || listing.isOfficialCareerSite)) {
    const domainNote = applyHost || announcementHost || listing.platform;
    return {
      status: "VERIFIED",
      notes: `Confirmed via official ${
        listing.isOfficialCareerSite ? "company career portal" : "ATS feed"
      } (${domainNote}).`,
      fraudSignals: [],
    };
  }

  if (listing.platform === "remotive" || listing.platform === "arbeitnow") {
    return {
      status: "NEEDS_VERIFICATION",
      notes: `Retrieved from ${listing.platform} aggregator; confirm directly on the employer's official careers page before applying.`,
      fraudSignals,
    };
  }

  return {
    status: "NEEDS_VERIFICATION",
    notes:
      fraudSignals.length > 0
        ? `Public announcement retrieved (${fraudSignals.join("; ")}). Verify on official company portal.`
        : "Public hiring post retrieved; vacancy has not yet been independently confirmed on the official company career portal or ATS.",
    fraudSignals,
  };
}
