import { fetchWithTimeout } from '@/lib/discovery/http';
import { stripHtmlToText } from '@/lib/discovery/extractors';
import { assertSafePublicUrl } from '@/lib/linkedin/url-validator';
import { parseLinkedInJobUrlParts } from '@/lib/linkedin/client-url-check';
import { KNOWN_OFFICIAL_EMPLOYER_DOMAINS } from '@/lib/discovery/company-trust';

interface SearchResult { title: string; link: string; snippet: string }
export interface PublicVacancy {
  title: string; company: string; description: string; location: string;
  employmentType: string; sourceUrl: string;
}
interface ResolverDependencies {
  search: (query: string) => Promise<SearchResult[]>;
  readPage: (url: string) => Promise<string>;
}
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const city = (value: string) => normalize(value).replace(/\bbangalore\b/g, 'bengaluru').replace(/\bgurgaon\b/g, 'gurugram');
const atsHosts = ['greenhouse.io', 'lever.co', 'ashbyhq.com', 'myworkdayjobs.com', 'smartrecruiters.com', 'icims.com'];
const hostIs = (host: string, domain: string) => host === domain || host.endsWith('.' + domain);

async function searchPublicIndex(query: string): Promise<SearchResult[]> {
  const serp = process.env.SERPAPI_API_KEY?.trim();
  const google = process.env.GOOGLE_CSE_API_KEY?.trim();
  const cx = process.env.GOOGLE_CSE_CX?.trim();
  if (!serp && !(google && cx)) return [];
  const url = new URL(serp ? 'https://serpapi.com/search.json' : 'https://www.googleapis.com/customsearch/v1');
  url.search = new URLSearchParams(serp
    ? { engine: 'google', q: query, num: '10', api_key: serp }
    : { key: google!, cx: cx!, q: query, num: '10' }).toString();
  try {
    const response = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/json' } }, 7000);
    if (!response.ok) return [];
    const data = await response.json() as { organic_results?: Array<Partial<SearchResult>>; items?: Array<Partial<SearchResult>> };
    return (data.organic_results ?? data.items ?? []).flatMap((r) => r.link && r.title
      ? [{ link: r.link, title: r.title, snippet: r.snippet || '' }] : []);
  } catch { return []; }
}
async function readPublicPage(url: string): Promise<string> {
  await assertSafePublicUrl(url);
  const response = await fetchWithTimeout(url, { redirect: 'manual', headers: { Accept: 'text/html' } }, 7000);
  return response.ok ? await response.text() : '';
}
function linkedInId(link: string): string | null {
  try { return parseLinkedInJobUrlParts(new URL(link)).jobId; } catch { return null; }
}
function indexedIdentity(result: SearchResult): { title: string; company: string; location: string } | null {
  const clean = result.title.replace(/\s*\|\s*LinkedIn\s*$/i, '').trim();
  // LinkedIn commonly indexes "Acme hiring Developer in Pune, India".
  const hiring = clean.match(/^(.+?)\s+is hiring\s+(.+?)\s+in\s+([^,]+)(?:,.*)?$/i)
    ?? clean.match(/^(.+?)\s+hiring\s+(.+?)\s+in\s+([^,]+)(?:,.*)?$/i);
  if (hiring) return { company: hiring[1].trim(), title: hiring[2].trim(), location: hiring[3].trim() };
  const parts = clean.split(/\s+at\s+|\s+[-–—|]\s+/i);
  if (parts.length !== 2 || parts.some((p) => p.length < 2)) return null;
  const location = (result.title + ' ' + result.snippet).match(/\b(Bengaluru|Bangalore|Hyderabad|Pune|Mumbai|Chennai|Noida|Gurugram|Gurgaon|Delhi|Kolkata|London|New York|Singapore|Toronto|Seattle|San Francisco|Remote)\b/i)?.[0] || '';
  return { title: parts[0].trim(), company: parts[1].trim(), location };
}

/** Read structured JobPosting records from public pages. */
export function parsePublicVacancies(html: string, sourceUrl: string): Array<PublicVacancy & { linkedId: string | null }> {
  const results: Array<PublicVacancy & { linkedId: string | null }> = [];
  for (const script of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const root: unknown = JSON.parse(script[1].trim());
      const records = Array.isArray(root) ? root : (root && typeof root === 'object' && '@graph' in root && Array.isArray(root['@graph']) ? root['@graph'] : [root]);
      for (const item of records) {
        if (!item || typeof item !== 'object' || item['@type'] !== 'JobPosting') continue;
        if (typeof item.validThrough === 'string' && Date.parse(item.validThrough) < Date.now()) continue;
        const org = item.hiringOrganization;
        const title = typeof item.title === 'string' ? stripHtmlToText(item.title) : '';
        const company = typeof org?.name === 'string' ? org.name.trim() : '';
        const description = typeof item.description === 'string' ? stripHtmlToText(item.description) : '';
        const loc = Array.isArray(item.jobLocation) ? item.jobLocation[0] : item.jobLocation;
        const address = loc?.address;
        const location = (address ? [address.addressLocality, address.addressRegion, typeof address.addressCountry === 'string' ? address.addressCountry : address.addressCountry?.name].filter(Boolean).join(', ') : '') || (item.jobLocationType === 'TELECOMMUTE' ? 'Remote' : '');
        const references = [item.url, item.sameAs, item.subjectOf].filter((v): v is string => typeof v === 'string');
        const linkedId = references.map(linkedInId).find(Boolean) || null;
        if (title && company && description.length >= 100) results.push({ title, company, description, location, employmentType: typeof item.employmentType === 'string' ? item.employmentType : '', sourceUrl, linkedId });
      }
    } catch { /* Ignore malformed structured data. */ }
  }
  return results;
}

/** Resolve only corroborated vacancies. Search snippets alone never become descriptions. */
export async function resolvePublicVacancy(
  linkedinJobId: string, deps: ResolverDependencies = { search: searchPublicIndex, readPage: readPublicPage }
): Promise<PublicVacancy | null> {
  let initial = await deps.search('"linkedin.com/jobs/view/' + linkedinJobId + '"').catch(() => []);
  // Slug URLs contain the ID at the end, not immediately after /view/.
  if (!initial.some((r) => linkedInId(r.link) === linkedinJobId)) {
    const indexed = await deps.search('site:linkedin.com/jobs/view/ "' + linkedinJobId + '"').catch(() => []);
    initial = [...initial, ...indexed];
  }
  const anchor = initial.find((r) => linkedInId(r.link) === linkedinJobId);
  const identity = anchor ? indexedIdentity(anchor) : null;
  const companyDomains = identity ? KNOWN_OFFICIAL_EMPLOYER_DOMAINS
    .filter((entry) => entry.companyCue.test(identity.company)).flatMap((entry) => entry.allowedDomains) : [];
  const extra = identity ? await deps.search('"' + identity.company + '" "' + identity.title + '" careers job').catch(() => []) : [];
  const candidates = [...extra, ...initial].filter((r) => {
    try {
      const url = new URL(r.link);
      return url.protocol === 'https:' && [...atsHosts, ...companyDomains].some((host) => hostIs(url.hostname, host));
    } catch { return false; }
  });
  const matches: PublicVacancy[] = [];
  const urls = [...new Set(candidates.map((r) => r.link))].slice(0, 6);
  // Keep a slow board from serially blocking all other candidates.
  await Promise.all(urls.map(async (url) => {
    try {
      for (const record of parsePublicVacancies(await deps.readPage(url), url)) {
        if (record.linkedId && record.linkedId !== linkedinJobId) continue;
        const exactId = record.linkedId === linkedinJobId;
        const location = identity?.location && (' ' + city(record.location) + ' ').includes(' ' + city(identity.location) + ' ');
        const corroborated = identity && normalize(record.title) === normalize(identity.title)
          && normalize(record.company) === normalize(identity.company) && Boolean(location);
        if (exactId || corroborated) matches.push(record);
      }
    } catch { /* Try the remaining public listings. */ }
  }));
  const unique = new Map(matches.map((m) => [m.sourceUrl + '|' + normalize(m.title) + '|' + normalize(m.location), m]));
  if (unique.size !== 1) return null;
  const match = [...unique.values()][0];
  return { title: match.title, company: match.company, description: match.description,
    location: match.location, employmentType: match.employmentType, sourceUrl: match.sourceUrl };
}
