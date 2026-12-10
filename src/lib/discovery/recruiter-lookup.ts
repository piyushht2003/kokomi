import { KNOWN_OFFICIAL_EMPLOYER_DOMAINS } from "@/lib/discovery/company-trust";
import { stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import type {
  DiscoveredOpportunity,
  PublicRecruiterFinding,
  RecruiterLookupResult,
} from "@/types/kokomi";

const NON_RECRUITING_PREFIXES = new Set([
  "privacy",
  "security",
  "noreply",
  "no-reply",
  "do-not-reply",
  "donotreply",
  "support",
  "help",
  "press",
  "media",
  "legal",
  "compliance",
  "accessibility",
  "accommodations",
  "accommodation",
  "gdpr",
  "dpo",
  "abuse",
  "billing",
  "sales",
  "marketing",
  "example",
]);

const HIRING_EMAIL_CUES = /\b(career|careers|recruit|recruiting|talent|jobs|hiring|hr|people|engineering-hiring)\b/i;

function extractEmails(text: string): string[] {
  const matches =
    text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [];
  const seen = new Set<string>();
  const valid: string[] = [];

  for (const raw of matches) {
    const email = raw.toLowerCase().trim();
    if (seen.has(email)) continue;
    const localPart = email.split("@")[0] ?? "";
    const domain = email.split("@")[1] ?? "";
    if (!domain || domain === "example.com") continue;
    if (NON_RECRUITING_PREFIXES.has(localPart)) continue;
    seen.add(email);
    valid.push(email);
  }
  return valid;
}

function getAllowedCorporateDomains(
  company: string,
  trustDomain?: string,
  officialUrl?: string
): string[] {
  const domains = new Set<string>();
  if (trustDomain) domains.add(trustDomain.toLowerCase());
  const known = KNOWN_OFFICIAL_EMPLOYER_DOMAINS.find((k) =>
    k.companyCue.test(company)
  );
  if (known) {
    known.allowedDomains.forEach((d) => domains.add(d.toLowerCase()));
  }
  try {
    if (officialUrl) {
      const host = new URL(officialUrl).hostname
        .toLowerCase()
        .replace(/^www\./, "");
      if (
        !host.includes("greenhouse.io") &&
        !host.includes("lever.co") &&
        !host.includes("ashbyhq.com")
      ) {
        domains.add(host);
      }
    }
  } catch {
    // ignore invalid URL
  }
  return Array.from(domains);
}

function domainMatchesList(domain: string, allowed: string[]): boolean {
  return allowed.some((a) => domain === a || domain.endsWith(`.${a}`));
}

/**
 * Searches ONLY permitted public metadata, accessible job pages, and announcement
 * provenance for recruiter contacts associated with an opportunity.
 * Never fabricates names, emails, or confidence levels.
 */
export async function lookupPublicRecruiterContacts(
  opportunity: DiscoveredOpportunity,
  extraAccessibleText = ""
): Promise<RecruiterLookupResult> {
  const findings: PublicRecruiterFinding[] = [];
  const checkedSources: string[] = [];
  const seenKeys = new Set<string>();

  const corporateDomains = getAllowedCorporateDomains(
    opportunity.company,
    opportunity.companyTrust?.officialDomain,
    opportunity.companyCareerUrl || opportunity.officialApplicationUrl
  );

  let fetchedPageText = "";
  const pageUrl =
    opportunity.officialApplicationUrl || opportunity.originalAnnouncementUrl;

  if (
    pageUrl &&
    /^https?:\/\//i.test(pageUrl) &&
    !pageUrl.toLowerCase().includes("linkedin.com")
  ) {
    checkedSources.push(pageUrl);
    try {
      const res = await fetchWithTimeout(
        pageUrl,
        {
          method: "GET",
          headers: { Accept: "text/html,application/json;q=0.9,*/*;q=0.8" },
        },
        6000
      );
      if (res.ok) {
        const raw = await res.text();
        // Extract mailto hrefs explicitly plus clean body text
        const mailtos = Array.from(
          raw.matchAll(/mailto:([^"'\s?>]+)/gi)
        ).map((m) => m[1]);
        fetchedPageText = `${mailtos.join(" ")}\n${stripHtmlToText(raw).slice(
          0,
          12000
        )}`;
      }
    } catch {
      // Honest failure — inspect stored text only
    }
  }

  checkedSources.push(
    `Stored listing description & source references (${opportunity.originalPlatform})`
  );

  const combinedText = [
    opportunity.description,
    extraAccessibleText,
    fetchedPageText,
  ]
    .filter(Boolean)
    .join("\n");

  // 1. Verifiable emails found directly in accessible job page / listing text
  for (const email of extractEmails(combinedText)) {
    const emailDomain = email.split("@")[1] ?? "";
    const matchesCorpDomain =
      corporateDomains.length > 0 &&
      domainMatchesList(emailDomain, corporateDomains);
    const hasHiringLocal = HIRING_EMAIL_CUES.test(email.split("@")[0] ?? "");
    const isPersonalCorp =
      matchesCorpDomain &&
      !/^(info|contact|hello|team|office)$/i.test(email.split("@")[0] ?? "");

    if (!matchesCorpDomain && !hasHiringLocal) continue;

    const key = `email:${email}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    findings.push({
      name: hasHiringLocal
        ? `${opportunity.company} Recruiting Team`
        : email.split("@")[0].replace(/[._-]/g, " "),
      role: hasHiringLocal
        ? "Public Recruiting Contact"
        : isPersonalCorp
          ? "Company Contact Listed on Job Post"
          : "Public Contact in Announcement",
      email,
      profileUrl: "",
      sourceUrl: pageUrl || opportunity.originalAnnouncementUrl,
      sourceLabel: matchesCorpDomain
        ? "Verified employer domain email on public listing"
        : "Email published in hiring announcement",
      confidence: matchesCorpDomain ? "high" : "medium",
      notes: matchesCorpDomain
        ? `Matches ${opportunity.company}'s verified domain (${emailDomain}) directly inside the accessible job posting.`
        : "Found directly in public posting text; domain does not match an independently verified corporate site, so verify before sending.",
    });
  }

  // 2. Named author/hiring manager in social announcement or structured listing
  if (opportunity.authorName || opportunity.authorHandle) {
    const profileUrl =
      opportunity.originalPlatform === "x" && opportunity.authorHandle
        ? `https://x.com/${opportunity.authorHandle.replace(/^@/, "")}`
        : opportunity.originalAnnouncementUrl;
    const key = `author:${opportunity.authorHandle || opportunity.authorName}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      findings.push({
        name:
          opportunity.authorName ||
          opportunity.authorHandle ||
          "Post Author",
        role: `Public ${opportunity.originalPlatform.toUpperCase()} Hiring Post Author`,
        email: "",
        profileUrl,
        sourceUrl: opportunity.originalAnnouncementUrl,
        sourceLabel: `${opportunity.originalPlatform} public post attribution`,
        confidence: "medium",
        notes:
          "No verified corporate email address was listed; public announcement author profile link preserved from source metadata.",
      });
    }
  }

  // 3. Explicit named contact in job description (without inventing an email!)
  const recruiterLine = combinedText.match(
    /(?:recruiter|hiring\s+manager|point\s+of\s+contact|contact\s+person)\s*[:\-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/
  );
  if (recruiterLine?.[1]) {
    const person = recruiterLine[1].trim();
    const key = `person:${person.toLowerCase()}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      findings.push({
        name: person,
        role: "Named Contact in Job Posting",
        email: "",
        profileUrl: "",
        sourceUrl: pageUrl || opportunity.originalAnnouncementUrl,
        sourceLabel: "Public job description text",
        confidence: "medium",
        notes:
          "Name appeared in the public job posting; no public email address was disclosed alongside it.",
      });
    }
  }

  const summaryNote =
    findings.length > 0
      ? `Found ${findings.length} publicly evidenced contact indicator(s) from ${checkedSources.length} checked source(s).`
      : `No publicly verifiable recruiter name or hiring email was disclosed on ${opportunity.company}'s accessible listing page or announcement metadata. Apply directly via the verified official destination.`;

  return {
    jobId: opportunity.id,
    company: opportunity.company,
    roleTitle: opportunity.title,
    findings,
    checkedSources,
    summaryNote,
  };
}
