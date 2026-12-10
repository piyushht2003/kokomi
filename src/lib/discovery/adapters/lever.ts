import { detectWorkArrangement, stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout, RateLimitError } from "@/lib/discovery/http";
import type {
  RawDiscoveredListing,
  SourceAdapterResult,
  WatchlistSyncNote,
} from "@/lib/discovery/types";

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  createdAt?: number;
  descriptionPlain?: string;
  description?: string;
  workplaceType?: string;
  categories?: {
    commitment?: string;
    department?: string;
    location?: string;
    team?: string;
  };
}

interface LeverTarget {
  id: string;
  name: string;
  careerUrl: string;
  atsBoardToken: string;
}

const MAX_JOBS_PER_BOARD = 35;

export async function syncLeverBoards(
  targets: LeverTarget[]
): Promise<SourceAdapterResult> {
  const listings: RawDiscoveredListing[] = [];
  const watchlistUpdates: WatchlistSyncNote[] = [];
  const completeBoardTokens: Array<{
    platform: "lever";
    companyName: string;
  }> = [];
  const errors: string[] = [];

  for (const target of targets) {
    if (!target.atsBoardToken) continue;
    try {
      const url = `https://api.lever.co/v0/postings/${encodeURIComponent(
        target.atsBoardToken
      )}?mode=json`;
      const res = await fetchWithTimeout(url, {
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        const msg = `HTTP ${res.status} from Lever "${target.atsBoardToken}"`;
        errors.push(`${target.name}: ${msg}`);
        watchlistUpdates.push({
          companyId: target.id,
          lastStatus: "error",
          lastNote: msg,
        });
        continue;
      }

      const postings = (await res.json()) as LeverPosting[];
      const all = Array.isArray(postings) ? postings : [];
      const indiaOrRemoteCue =
        /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurugram|gurgaon|delhi|remote|worldwide)\b/i;
      const prioritized = all
        .filter((p) =>
          /\b(software|frontend|front-end|full[- ]?stack|react|typescript|javascript|engineer|developer|graduate|new grad|intern|early career|entry)\b/i.test(
            p.text
          )
        )
        .sort((a, b) => {
          const aScore =
            indiaOrRemoteCue.test(a.categories?.location ?? "") ||
            a.workplaceType === "remote"
              ? 1
              : 0;
          const bScore =
            indiaOrRemoteCue.test(b.categories?.location ?? "") ||
            b.workplaceType === "remote"
              ? 1
              : 0;
          return bScore - aScore;
        })
        .slice(0, MAX_JOBS_PER_BOARD);

      for (const job of prioritized) {
        const description =
          job.descriptionPlain?.trim() || stripHtmlToText(job.description ?? "");
        const location = job.categories?.location?.trim() || "Unspecified";
        const workArrangement =
          job.workplaceType === "remote"
            ? "Remote"
            : job.workplaceType === "hybrid"
              ? "Hybrid"
              : job.workplaceType === "onsite"
                ? "On-site"
                : detectWorkArrangement(location, description);

        listings.push({
          externalId: `lever-${target.atsBoardToken}-${job.id}`,
          platform: "lever",
          title: job.text,
          company: target.name,
          description,
          location,
          workArrangement,
          employmentType: job.categories?.commitment || "Full-time",
          originalAnnouncementUrl: job.hostedUrl,
          officialApplicationUrl: job.applyUrl || job.hostedUrl,
          companyCareerUrl: target.careerUrl,
          postedAt: job.createdAt ? new Date(job.createdAt) : null,
          isOfficialAts: true,
          watchlistCompanyId: target.id,
        });
      }

      completeBoardTokens.push({
        platform: "lever",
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
          sourceId: "lever",
          displayName: "Lever Public ATS",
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
    sourceId: "lever",
    displayName: "Lever Public ATS",
    category: "ats",
    accessStatus: errors.length > 0 && listings.length === 0 ? "error" : "ok",
    statusMessage:
      errors.length > 0
        ? `Retrieved ${listings.length} roles with partial warnings (${errors.join("; ")})`
        : `Retrieved ${listings.length} live roles across ${completeBoardTokens.length} Lever board(s).`,
    listings,
    watchlistUpdates,
    completeBoardTokens,
    error: errors.join("; "),
  };
}
