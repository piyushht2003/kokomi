import { detectWorkArrangement, stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout, RateLimitError } from "@/lib/discovery/http";
import type {
  RawDiscoveredListing,
  SourceAdapterResult,
  WatchlistSyncNote,
} from "@/lib/discovery/types";

interface AmazonJobRecord {
  id_icims: string;
  title: string;
  company_name?: string;
  normalized_location?: string;
  location?: string;
  job_path: string;
  posted_date?: string;
  description_short?: string;
  description?: string;
  basic_qualifications?: string;
  preferred_qualifications?: string;
  is_intern?: boolean;
}

export async function syncAmazonJobs(
  amazonWatchlistId?: string
): Promise<SourceAdapterResult> {
  const queries = [
    "https://www.amazon.jobs/en/search.json?result_limit=20&country=IND&category[]=software-development&sort=recent",
    "https://www.amazon.jobs/en/search.json?result_limit=15&country=IND&base_query=Software+Development+Engineer&sort=recent",
    "https://www.amazon.jobs/en/search.json?result_limit=10&base_query=Software+Development+Engineer+Graduate&sort=recent",
  ];

  const seenIds = new Set<string>();
  const listings: RawDiscoveredListing[] = [];
  const errors: string[] = [];

  for (const url of queries) {
    try {
      const res = await fetchWithTimeout(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        errors.push(`HTTP ${res.status} from Amazon Jobs`);
        continue;
      }
      const data = (await res.json()) as { jobs?: AmazonJobRecord[] };
      for (const job of data.jobs ?? []) {
        if (!job.id_icims || seenIds.has(job.id_icims)) continue;
        seenIds.add(job.id_icims);

        const fullUrl = job.job_path.startsWith("http")
          ? job.job_path
          : `https://www.amazon.jobs${job.job_path}`;

        const rawDesc = [
          job.description_short,
          job.description,
          job.basic_qualifications
            ? `Basic Qualifications:\n${job.basic_qualifications}`
            : "",
          job.preferred_qualifications
            ? `Preferred Qualifications:\n${job.preferred_qualifications}`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n");

        const description = stripHtmlToText(rawDesc);
        const location =
          job.normalized_location || job.location || "Multiple Locations";

        let postedAt: Date | null = null;
        if (job.posted_date) {
          const parsed = new Date(job.posted_date);
          if (!Number.isNaN(parsed.getTime())) postedAt = parsed;
        }

        listings.push({
          externalId: `amazon-${job.id_icims}`,
          platform: "amazon_jobs",
          title: job.title,
          company: "Amazon",
          description,
          location,
          workArrangement: detectWorkArrangement(location, description),
          employmentType: job.is_intern ? "Internship" : "Full-time",
          originalAnnouncementUrl: fullUrl,
          officialApplicationUrl: fullUrl,
          companyCareerUrl: "https://www.amazon.jobs/en/teams/university-recruiting",
          postedAt,
          isOfficialCareerSite: true,
          watchlistCompanyId: amazonWatchlistId,
        });
      }
    } catch (err) {
      if (err instanceof RateLimitError) {
        return {
          sourceId: "amazon_jobs",
          displayName: "Amazon Jobs Official API",
          category: "company_career",
          accessStatus: "error",
          statusMessage: err.message,
          listings,
          error: err.message,
          rateLimitResetAt: err.resetAt,
        };
      }
      errors.push(err instanceof Error ? err.message : "Fetch error");
    }
  }

  const watchlistUpdates: WatchlistSyncNote[] = amazonWatchlistId
    ? [
        {
          companyId: amazonWatchlistId,
          lastStatus: errors.length > 0 && listings.length === 0 ? "error" : "ok",
          lastNote:
            listings.length > 0
              ? `Retrieved ${listings.length} live roles via Amazon Jobs official search JSON.`
              : errors.join("; ") || "No matching roles returned.",
        },
      ]
    : [];

  return {
    sourceId: "amazon_jobs",
    displayName: "Amazon Jobs Official API",
    category: "company_career",
    accessStatus: errors.length > 0 && listings.length === 0 ? "error" : "ok",
    statusMessage:
      listings.length > 0
        ? `Retrieved ${listings.length} live official listings from Amazon Jobs.`
        : errors.join("; ") || "No roles returned.",
    listings,
    watchlistUpdates,
    error: errors.join("; "),
  };
}
