import { detectWorkArrangement, stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout, RateLimitError } from "@/lib/discovery/http";
import type {
  RawDiscoveredListing,
  SourceAdapterResult,
  WatchlistSyncNote,
} from "@/lib/discovery/types";

interface AshbyJob {
  id: string;
  title: string;
  location?: string;
  employmentType?: string;
  isRemote?: boolean;
  publishedAt?: string;
  jobUrl: string;
  applyUrl?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

interface AshbyTarget {
  id: string;
  name: string;
  careerUrl: string;
  atsBoardToken: string;
}

const MAX_JOBS_PER_BOARD = 35;

export async function syncAshbyBoards(
  targets: AshbyTarget[]
): Promise<SourceAdapterResult> {
  const listings: RawDiscoveredListing[] = [];
  const watchlistUpdates: WatchlistSyncNote[] = [];
  const completeBoardTokens: Array<{
    platform: "ashby";
    companyName: string;
  }> = [];
  const errors: string[] = [];

  for (const target of targets) {
    if (!target.atsBoardToken) continue;
    try {
      const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(
        target.atsBoardToken
      )}`;
      const res = await fetchWithTimeout(url, {
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        const msg = `HTTP ${res.status} from Ashby "${target.atsBoardToken}"`;
        errors.push(`${target.name}: ${msg}`);
        watchlistUpdates.push({
          companyId: target.id,
          lastStatus: "error",
          lastNote: msg,
        });
        continue;
      }

      const data = (await res.json()) as { jobs?: AshbyJob[] };
      const all = Array.isArray(data.jobs) ? data.jobs : [];
      const indiaOrRemoteCue =
        /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurugram|gurgaon|delhi|remote|worldwide)\b/i;
      const prioritized = all
        .filter((j) =>
          /\b(software|frontend|front-end|full[- ]?stack|react|typescript|javascript|engineer|developer|graduate|new grad|intern|early career|entry)\b/i.test(
            j.title
          )
        )
        .sort((a, b) => {
          const aScore = indiaOrRemoteCue.test(a.location ?? "") || a.isRemote ? 1 : 0;
          const bScore = indiaOrRemoteCue.test(b.location ?? "") || b.isRemote ? 1 : 0;
          return bScore - aScore;
        })
        .slice(0, MAX_JOBS_PER_BOARD);

      for (const job of prioritized) {
        const description =
          job.descriptionPlain?.trim() ||
          stripHtmlToText(job.descriptionHtml ?? "");
        const location = job.location?.trim() || "Unspecified";
        const workArrangement = job.isRemote
          ? "Remote"
          : detectWorkArrangement(location, description);

        listings.push({
          externalId: `ashby-${target.atsBoardToken}-${job.id}`,
          platform: "ashby",
          title: job.title,
          company: target.name,
          description,
          location,
          workArrangement,
          employmentType: job.employmentType || "Full-time",
          originalAnnouncementUrl: job.jobUrl,
          officialApplicationUrl: job.applyUrl || job.jobUrl,
          companyCareerUrl: target.careerUrl,
          postedAt: job.publishedAt ? new Date(job.publishedAt) : null,
          isOfficialAts: true,
          watchlistCompanyId: target.id,
        });
      }

      completeBoardTokens.push({
        platform: "ashby",
        companyName: target.name,
      });

      watchlistUpdates.push({
        companyId: target.id,
        lastStatus: "ok",
        lastNote: `Retrieved ${prioritized.length} engineering/grad jobs (${all.length} total on board).`,
      });
    } catch (err) {
      if (err instanceof RateLimitError) {
        return {
          sourceId: "ashby",
          displayName: "Ashby Public ATS",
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
    sourceId: "ashby",
    displayName: "Ashby Public ATS",
    category: "ats",
    accessStatus: errors.length > 0 && listings.length === 0 ? "error" : "ok",
    statusMessage:
      errors.length > 0
        ? `Retrieved ${listings.length} roles with partial warnings (${errors.join("; ")})`
        : `Retrieved ${listings.length} live roles across ${completeBoardTokens.length} Ashby board(s).`,
    listings,
    watchlistUpdates,
    completeBoardTokens,
    error: errors.join("; "),
  };
}
