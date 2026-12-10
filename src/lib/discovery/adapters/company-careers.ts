import { detectWorkArrangement, stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import type {
  RawDiscoveredListing,
  SourceAdapterResult,
  WatchlistSyncNote,
} from "@/lib/discovery/types";

interface CareerTarget {
  id: string;
  name: string;
  careerUrl: string;
  programmes: string[];
}

interface JsonLdJobPosting {
  "@type"?: string | string[];
  title?: string;
  description?: string;
  datePosted?: string;
  validThrough?: string;
  employmentType?: string | string[];
  url?: string;
  hiringOrganization?: { name?: string };
  jobLocation?: {
    address?: {
      addressLocality?: string;
      addressRegion?: string;
      addressCountry?: string;
    };
  };
  jobLocationType?: string;
}

function extractJsonLdJobPostings(html: string): JsonLdJobPosting[] {
  const results: JsonLdJobPosting[] = [];
  const regex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const item of items) {
        const typeVal = item?.["@type"];
        const isJob =
          typeVal === "JobPosting" ||
          (Array.isArray(typeVal) && typeVal.includes("JobPosting"));
        if (isJob && item.title) {
          results.push(item as JsonLdJobPosting);
        }
      }
    } catch {
      // Ignore invalid JSON-LD blocks
    }
  }
  return results;
}

/**
 * Inspects official company career portals respectfully via standard HTTP GET.
 * Extracts structured JobPosting JSON-LD if published in static HTML,
 * and honestly reports JS-rendered portals or anti-bot protections without bypassing them.
 */
export async function syncOfficialCompanyCareers(
  targets: CareerTarget[]
): Promise<SourceAdapterResult> {
  const listings: RawDiscoveredListing[] = [];
  const watchlistUpdates: WatchlistSyncNote[] = [];
  let accessibleCount = 0;
  let restrictedCount = 0;

  for (const target of targets) {
    try {
      const res = await fetchWithTimeout(
        target.careerUrl,
        {
          headers: {
            Accept: "text/html,application/xhtml+xml",
          },
        },
        7500
      );

      if (!res.ok) {
        restrictedCount++;
        watchlistUpdates.push({
          companyId: target.id,
          lastStatus: res.status === 403 || res.status === 429 ? "restricted" : "error",
          lastNote: `Official portal returned HTTP ${res.status}. Open directly in browser to check ${target.programmes.join(", ") || "openings"}.`,
        });
        continue;
      }

      const html = await res.text();
      const lower = html.slice(0, 15000).toLowerCase();

      if (
        lower.includes("cf-browser-verification") ||
        lower.includes("challenge-platform") ||
        lower.includes("captcha")
      ) {
        restrictedCount++;
        watchlistUpdates.push({
          companyId: target.id,
          lastStatus: "restricted",
          lastNote: `Portal uses interactive anti-bot/JS verification. Check ${target.careerUrl} manually.`,
        });
        continue;
      }

      accessibleCount++;
      const jsonLdJobs = extractJsonLdJobPostings(html);

      if (jsonLdJobs.length > 0) {
        for (const jp of jsonLdJobs.slice(0, 20)) {
          const addr = jp.jobLocation?.address;
          const loc =
            [addr?.addressLocality, addr?.addressRegion, addr?.addressCountry]
              .filter(Boolean)
              .join(", ") || "See official portal";
          const desc = stripHtmlToText(jp.description || "");
          const applyUrl = jp.url || target.careerUrl;

          listings.push({
            externalId: `career-${target.id}-${encodeURIComponent(jp.title || "")}`,
            platform: "company_career",
            title: jp.title || "Role",
            company: jp.hiringOrganization?.name || target.name,
            description: desc,
            location: loc,
            workArrangement:
              jp.jobLocationType === "TELECOMMUTE"
                ? "Remote"
                : detectWorkArrangement(loc, desc),
            employmentType: Array.isArray(jp.employmentType)
              ? jp.employmentType.join(", ")
              : jp.employmentType || "",
            originalAnnouncementUrl: applyUrl,
            officialApplicationUrl: applyUrl,
            companyCareerUrl: target.careerUrl,
            postedAt: jp.datePosted ? new Date(jp.datePosted) : null,
            expiresAt: jp.validThrough ? new Date(jp.validThrough) : null,
            isOfficialCareerSite: true,
            watchlistCompanyId: target.id,
          });
        }

        watchlistUpdates.push({
          companyId: target.id,
          lastStatus: "ok",
          lastNote: `Extracted ${jsonLdJobs.length} structured JobPosting record(s) from official portal.`,
        });
      } else {
        watchlistUpdates.push({
          companyId: target.id,
          lastStatus: "js_rendered",
          lastNote: `Portal reachable (HTTP 200), but listings load dynamically via client-side portal. Monitoring link active; no static JobPosting JSON-LD published.`,
        });
      }
    } catch (err) {
      restrictedCount++;
      watchlistUpdates.push({
        companyId: target.id,
        lastStatus: "unreachable",
        lastNote: `Portal check failed (${
          err instanceof Error ? err.message : "timeout"
        }). Check official link directly.`,
      });
    }
  }

  return {
    sourceId: "company_career",
    displayName: "Official Company Career Pages",
    category: "company_career",
    accessStatus: accessibleCount > 0 ? "ok" : "error",
    statusMessage: `Checked ${targets.length} company portals (${accessibleCount} reachable, ${restrictedCount} restricted/unreachable, ${listings.length} structured JobPostings extracted). Most enterprise portals render vacancies client-side.`,
    listings,
    watchlistUpdates,
  };
}
