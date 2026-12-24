import dns from "node:dns/promises";
import { findSnovRecruiterEmails } from "./snov";
import { KNOWN_OFFICIAL_EMPLOYER_DOMAINS } from "@/lib/discovery/company-trust";
import { stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import type { ExtractedLinkedInJob } from "@/lib/linkedin/job-extractor";
import { assertSafePublicUrl } from "@/lib/linkedin/url-validator";
import type {
  CompanyIntelligenceReport,
  EmailConfidenceLabel,
  LinkedInDiscoveredEmail,
  LinkedInDiscoveredRecruiter,
} from "@/types/kokomi";

const NON_RECRUITING_LOCALS = new Set([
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
  "test",
]);

const GENERIC_HIRING_LOCALS = new Set([
  "careers",
  "career",
  "jobs",
  "hiring",
  "recruiting",
  "recruitment",
  "talent",
  "hr",
  "people",
  "info",
  "contact",
  "hello",
  "team",
]);

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const STRICT_EMAIL_SYNTAX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

function isValidEmailSyntax(email: string): boolean {
  return STRICT_EMAIL_SYNTAX.test(email.trim());
}

function getCorporateDomains(company: string, officialDomain: string): string[] {
  const out = new Set<string>();
  if (officialDomain) out.add(officialDomain.toLowerCase());
  const known = KNOWN_OFFICIAL_EMPLOYER_DOMAINS.find((k) =>
    k.companyCue.test(company)
  );
  if (known) {
    known.allowedDomains.forEach((d) => out.add(d.toLowerCase()));
  }
  return Array.from(out);
}

function domainMatchesCorporate(domain: string, allowed: string[]): boolean {
  const d = domain.toLowerCase();
  return allowed.some((a) => d === a || d.endsWith(`.${a}`));
}

async function resolveDomainMx(domain: string): Promise<{
  found: boolean;
  hosts: string[];
}> {
  try {
    const mx = await dns.resolveMx(domain);
    const hosts = mx
      .sort((a, b) => a.priority - b.priority)
      .map((m) => m.exchange)
      .filter(Boolean)
      .slice(0, 4);
    return { found: hosts.length > 0, hosts };
  } catch {
    return { found: false, hosts: [] };
  }
}

/**
 * Discovers publicly disclosed emails from permitted company websites and job text,
 * validating syntax, corporate domain alignment, and DNS MX configuration.
 * Never fabricates personal recruiter addresses or labels guesses as Verified.
 */
export async function discoverAndValidateRecruiterEmails(params: {
  extracted: ExtractedLinkedInJob;
  vacancySourceUrl?: string;
  companyIntel: CompanyIntelligenceReport;
  recruiters: LinkedInDiscoveredRecruiter[];
}): Promise<{
  emails: LinkedInDiscoveredEmail[];
  emailDiscoveryNote: string;
}> {
  const corporateDomains = getCorporateDomains(
    companyIntel_name(params.companyIntel),
    params.companyIntel.officialDomain
  );

  interface CandidateEmailHit {
    email: string;
    sourceName: string;
    sourceUrl: string;
    recruiterName: string;
    explicitlyPersonal: boolean;
    explicitlyPublished: boolean;
  }

  const hits = new Map<string, CandidateEmailHit>();

  const collectFromText = (
    text: string,
    sourceName: string,
    sourceUrl: string,
    explicitlyPublished: boolean
  ) => {
    const matches = text.match(EMAIL_REGEX) ?? [];
    for (const raw of matches) {
      const email = raw.toLowerCase().trim();
      const [localPart = "", domain = ""] = email.split("@");
      if (!localPart || !domain || domain === "example.com") continue;
      if (NON_RECRUITING_LOCALS.has(localPart)) continue;
      if (!isValidEmailSyntax(email)) continue;

      const isCorpDomain =
        corporateDomains.length > 0 &&
        domainMatchesCorporate(domain, corporateDomains);
      const isGenericInbox = GENERIC_HIRING_LOCALS.has(localPart);
      if (!isCorpDomain && !isGenericInbox) continue;

      // Match email local-part cleanly to a discovered recruiter if named
      const matchedRecruiter = params.recruiters.find((r) => {
        if (!text.toLowerCase().includes(r.name.toLowerCase())) return false;
        const parts = r.name.toLowerCase().split(/\s+/).filter((p) => p.length > 1);
        if (parts.length < 2) return false;
        const compact = localPart.replace(/[._-]/g, '');
        const full = parts.join('');
        const firstInitial = parts[0][0] + parts.slice(1).join('');
        return compact === full || compact === firstInitial || compact === parts[0] + parts[parts.length - 1][0];
      });
      if (!isGenericInbox && !matchedRecruiter) continue;

      if (!hits.has(email) || (explicitlyPublished && !hits.get(email)?.explicitlyPublished)) {
        hits.set(email, {
          email,
          sourceName,
          sourceUrl,
          recruiterName:
            matchedRecruiter?.name ||
            `${params.companyIntel.officialName} company inbox`,
          explicitlyPersonal: !isGenericInbox && Boolean(matchedRecruiter || isCorpDomain),
          explicitlyPublished,
        });
      }
    }
  };

  // 1. Scan pasted/extracted job description text
  collectFromText(
    params.extracted.description,
    params.vacancySourceUrl ? "Public vacancy" : "Job description",
    params.vacancySourceUrl || params.extracted.canonicalLinkedinUrl,
    params.extracted.extractionStatus === 'retrieved_public'
  );

  // 2. Scan verified external official application URL and company contact/careers pages
  const urlsToInspect = Array.from(
    new Set(
      [
        params.extracted.officialApplicationUrl,
        params.companyIntel.officialCareerMatchUrl,
        params.companyIntel.officialWebsite,
        ...(params.companyIntel.officialWebsite
          ? (() => {
              try {
                const origin = new URL(params.companyIntel.officialWebsite).origin;
                return [`${origin}/careers`, `${origin}/contact`, `${origin}/jobs`];
              } catch {
                return [];
              }
            })()
          : []),
      ].filter(
        (u): u is string =>
          Boolean(u) &&
          /^https?:\/\//i.test(u) &&
          !/linkedin\.com/i.test(u)
      )
    )
  ).slice(0, 5);

  const inspectPublicPage = async (pageUrl: string) => {
    try {
      await assertSafePublicUrl(pageUrl);
      const res = await fetchWithTimeout(
        pageUrl,
        { redirect: "manual", headers: { Accept: "text/html" } },
        4500
      );
      if (!res.ok) return;
      const html = await res.text();
      const mailtos = Array.from(html.matchAll(/mailto:([^"'\s?>]+)/gi)).map(
        (m) => m[1]
      );
      const pageText = `${mailtos.join(" ")}\n${stripHtmlToText(html).slice(
        0,
        12000
      )}`;
      collectFromText(
        pageText,
        `Public company page (${new URL(pageUrl).hostname.replace(/^www\./, "")})`,
        pageUrl,
        domainMatchesCorporate(new URL(pageUrl).hostname, corporateDomains) || pageUrl === params.vacancySourceUrl
      );
    } catch {
      // ignore unreachable page without guessing emails
    }
  };
  for (const pageUrl of urlsToInspect) await inspectPublicPage(pageUrl);

  // Search the company's public pages when the usual careers links yield no contact.
  // Search results are only leads. The address must appear on the page itself.
  if (hits.size === 0 && corporateDomains.length > 0) {
    const serpKey = process.env.SERPAPI_API_KEY?.trim();
    const googleKey = process.env.GOOGLE_CSE_API_KEY?.trim();
    const googleCx = process.env.GOOGLE_CSE_CX?.trim();
    const query = `site:${corporateDomains[0]} (careers OR recruiting OR hiring) (email OR contact)`;
    try {
      let searchUrl = '';
      if (serpKey) {
        const url = new URL('https://serpapi.com/search.json');
        url.search = new URLSearchParams({ engine: 'google', q: query, num: '5', api_key: serpKey }).toString();
        searchUrl = url.toString();
      } else if (googleKey && googleCx) {
        const url = new URL('https://www.googleapis.com/customsearch/v1');
        url.search = new URLSearchParams({ key: googleKey, cx: googleCx, q: query, num: '5' }).toString();
        searchUrl = url.toString();
      }
      if (searchUrl) {
        const response = await fetchWithTimeout(searchUrl, { headers: { Accept: 'application/json' } }, 7000);
        if (response.ok) {
          const data = await response.json() as { organic_results?: Array<{ link?: string }>; items?: Array<{ link?: string }> };
          const links = (data.organic_results ?? data.items ?? []).map((item) => item.link).filter((link): link is string => {
            if (!link) return false;
            try { return domainMatchesCorporate(new URL(link).hostname, corporateDomains); } catch { return false; }
          });
          for (const link of [...new Set(links)].filter((link) => !urlsToInspect.includes(link)).slice(0, 3)) {
            await inspectPublicPage(link);
          }
        }
      }
    } catch {
      // Search is optional. Preserve any results from the direct company pages.
    }
  }

  // 3. Optional Snov.io lookup for known recruiters without a published address.
  const pendingRecruiters = params.recruiters.slice(0, 2).filter((rec) =>
    !Array.from(hits.values()).some((hit) => hit.explicitlyPublished && hit.recruiterName === rec.name)
  );
  if (params.companyIntel.officialDomain && pendingRecruiters.length) {
    const suggestions = await findSnovRecruiterEmails(
      pendingRecruiters.map((rec) => rec.name), params.companyIntel.officialDomain
    );
    const normalizeName = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
    for (const suggestion of suggestions) {
      const rec = pendingRecruiters.find((item) => normalizeName(item.name) === normalizeName(suggestion.name));
      const email = suggestion.email;
      if (!rec || !isValidEmailSyntax(email) || !domainMatchesCorporate(email.split("@")[1] || "", corporateDomains) || hits.has(email)) continue;
      hits.set(email, {
        email,
        sourceName: "Snov.io email finder",
        sourceUrl: "",
        recruiterName: rec.name,
        explicitlyPersonal: true,
        explicitlyPublished: false,
      });
    }
  }

  // Validate syntax + corporate domain match + real DNS MX records
  const mxCache = new Map<string, { found: boolean; hosts: string[] }>();
  const discoveredEmails: LinkedInDiscoveredEmail[] = [];

  for (const hit of hits.values()) {
    const emailDomain = hit.email.split("@")[1] ?? "";
    const localPart = hit.email.split("@")[0] ?? "";
    const isGenericInbox = GENERIC_HIRING_LOCALS.has(localPart);
    const matchesOfficialDomain =
      corporateDomains.length > 0 &&
      domainMatchesCorporate(emailDomain, corporateDomains);

    let mx = mxCache.get(emailDomain);
    if (!mx) {
      mx = await resolveDomainMx(emailDomain);
      mxCache.set(emailDomain, mx);
    }

    // A published company inbox is verified as a company contact, never as a personal mailbox.
    const confidenceLabel: EmailConfidenceLabel =
      hit.explicitlyPublished && matchesOfficialDomain
        ? "Verified public source"
        : "Unconfirmed";

    const sourceStatusNote = hit.explicitlyPublished
      ? `Explicitly published on ${hit.sourceName}.`
      : `Not independently confirmed on a public page (${hit.sourceName}).`;

    const domainStatusNote = matchesOfficialDomain
      ? `Matches official corporate domain (${emailDomain}).`
      : `Domain (${emailDomain}) differs from verified corporate domain.`;

    const mxStatusNote = mx.found
      ? `DNS MX configured (${mx.hosts[0]}).`
      : `DNS MX records not verified for ${emailDomain}.`;

    const genericNotice = isGenericInbox
      ? " Company inbox; it is not a personal recruiter mailbox."
      : "";

    discoveredEmails.push({
      email: hit.email,
      recruiterName: hit.recruiterName,
      confidenceLabel,
      sourceName: hit.sourceName,
      sourceUrl: hit.sourceUrl,
      syntaxValid: isValidEmailSyntax(hit.email),
      emailDomain,
      matchesOfficialDomain,
      mxRecordsFound: mx.found,
      mxHosts: mx.hosts,
      mailboxVerificationNote: `${sourceStatusNote} ${domainStatusNote} ${mxStatusNote} Mailbox existence was not SMTP-probed.${genericNotice}`,
      isGenericInbox,
    });
  }

  // Sort Verified public source first, then personal unconfirmed, then generic inboxes
  discoveredEmails.sort((a, b) => {
    const rank = (e: LinkedInDiscoveredEmail) =>
      e.confidenceLabel === 'Verified public source' ? (e.isGenericInbox ? 1 : 0) : (e.isGenericInbox ? 3 : 2);
    return rank(a) - rank(b);
  });

  const personalVerifiedCount = discoveredEmails.filter(
    (e) => e.confidenceLabel === "Verified public source" && !e.isGenericInbox
  ).length;

  const emailDiscoveryNote =
    discoveredEmails.length === 0
      ? `Unavailable: No publicly disclosed recruiter email address was found for ${params.companyIntel.officialName}. Use the recruiter's LinkedIn profile or apply directly through the official application portal.`
      : personalVerifiedCount > 0
        ? `Found ${personalVerifiedCount} email(s) from verified public sources (plus ${discoveredEmails.length - personalVerifiedCount} generic/unconfirmed contact(s)).`
        : discoveredEmails.some((e) => e.isGenericInbox && e.confidenceLabel === 'Verified public source')
          ? 'A publicly listed company inbox was found. No personal recruiter email was verified.'
          : 'Contact information is unconfirmed. No public recruiter email was verified.';

  return {
    emails: discoveredEmails,
    emailDiscoveryNote,
  };
}

function companyIntel_name(intel: CompanyIntelligenceReport): string {
  return intel.officialName;
}
