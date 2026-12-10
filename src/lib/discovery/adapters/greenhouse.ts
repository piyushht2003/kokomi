import { detectWorkArrangement, stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout, RateLimitError } from "@/lib/discovery/http";
import type {
  RawDiscoveredListing,
  SourceAdapterResult,
  WatchlistSyncNote,
} from "@/lib/discovery/types";

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at: string;
  location?: { name?: string };
  content?: string;
}

interface GreenhouseBoardTarget {
  id: string;
  name: string;
  careerUrl: string;
  atsBoardToken: string;
}

const MAX_JOBS_PER_BOARD = 35;

export async function syncGreenhouseBoards(
  targets: GreenhouseBoardTarget[]
): Promise<SourceAdapterResult> {
  const listings: RawDiscoveredListing[] = [];
  const watchlistUpdates: WatchlistSyncNote[] = [];
  const completeBoardTokens: Array<{
    platform: "greenhouse";
    companyName: string;
  }> = [];
  const errors: string[] = [];

  for (const target of targets) {
    if (!target.atsBoardToken) continue;
    try {
      const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(
        target.atsBoardToken
      )}/jobs?content=true`;
      const res = await fetchWithTimeout(url, {
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        const msg = `HTTP ${res.status} from Greenhouse board "${target.atsBoardToken}"`;
        errors.push(`${target.name}: ${msg}`);
        watchlistUpdates.push({
          companyId: target.id,
          lastStatus: "error",
          lastNote: msg,
        });
        continue;
      }

      const data = (await res.json()) as { jobs?: GreenhouseJob[] };
      const allJobs = Array.isArray(data.jobs) ? data.jobs : [];

      // Prioritize India & Remote roles alongside engineering titles before clipping
      const indiaOrRemoteCue =
        /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurugram|gurgaon|delhi|remote|worldwide)\b/i;
      const prioritized = allJobs
        .filter((j) =>
          /\b(software|frontend|front-end|full[- ]?stack|react|typescript|javascript|engineer|developer|graduate|new grad|intern|early career|entry)\b/i.test(
            j.title
          )
        )
        .sort((a, b) => {
          const aIndia = indiaOrRemoteCue.test(a.location?.name ?? "") ? 1 : 0;
          const bIndia = indiaOrRemoteCue.test(b.location?.name ?? "") ? 1 : 0;
          return bIndia - aIndia;
        })
        .slice(0, MAX_JOBS_PER_BOARD);

      for (const job of prioritized) {
        const description = stripHtmlToText(job.content ?? "");
        const location = job.location?.name?.trim() || "Unspecified";
        listings.push({
          externalId: `gh-${target.atsBoardToken}-${job.id}`,
          platform: "greenhouse",
          title: job.title,
          company: target.name,
          description,
          location,
          workArrangement: detectWorkArrangement(location, description),
          employmentType: /\bintern/i.test(job.title)
            ? "Internship"
            : "Full-time",
          originalAnnouncementUrl: job.absolute_url,
          officialApplicationUrl: job.absolute_url,
          companyCareerUrl: target.careerUrl,
          postedAt: job.updated_at ? new Date(job.updated_at) : null,
          isOfficialAts: true,
          watchlistCompanyId: target.id,
        });
      }

      completeBoardTokens.push({
        platform: "greenhouse",
        companyName: target.name,
      });

      watchlistUpdates.push({
        companyId: target.id,
        lastStatus: "ok",
        lastNote: `Retrieved ${prioritized.length} engineering/grad jobs (${allJobs.length} total on board).`,
      });
    } catch (err) {
      if (err instanceof RateLimitError) {
        return {
          sourceId: "greenhouse",
          displayName: "Greenhouse Public ATS",
          category: "ats",
          accessStatus: "error",
          statusMessage: err.message,
          listings,
          watchlistUpdates,
          error: err.message,
          rateLimitResetAt: err.resetAt,
        };
      }
      const msg = err instanceof Error ? err.message : "Fetch error";
      errors.push(`${target.name}: ${msg}`);
      watchlistUpdates.push({
        companyId: target.id,
        lastStatus: "error",
        lastNote: msg,
      });
    }
  }

  return {
    sourceId: "greenhouse",
    displayName: "Greenhouse Public ATS",
    category: "ats",
    accessStatus: errors.length > 0 && listings.length === 0 ? "error" : "ok",
    statusMessage:
      errors.length > 0
        ? `Retrieved ${listings.length} roles with partial warnings (${errors.join("; ")})`
        : `Retrieved ${listings.length} live roles across ${completeBoardTokens.length} Greenhouse board(s).`,
    listings,
    watchlistUpdates,
    completeBoardTokens,
    error: errors.join("; "),
  };
}
