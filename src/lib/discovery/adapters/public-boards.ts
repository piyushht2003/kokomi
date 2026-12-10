import { detectWorkArrangement, stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout, RateLimitError } from "@/lib/discovery/http";
import type { RawDiscoveredListing, SourceAdapterResult } from "@/lib/discovery/types";

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
}

export async function syncRemotiveBoard(): Promise<SourceAdapterResult> {
  try {
    const res = await fetchWithTimeout(
      "https://remotive.com/api/remote-jobs?category=software-dev&limit=20",
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) {
      return {
        sourceId: "remotive",
        displayName: "Remotive Public Board",
        category: "job_board",
        accessStatus: "error",
        statusMessage: `Remotive returned HTTP ${res.status}`,
        listings: [],
        error: `HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { jobs?: RemotiveJob[] };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];

    const listings: RawDiscoveredListing[] = jobs.map((job) => ({
      externalId: `remotive-${job.id}`,
      platform: "remotive",
      title: job.title,
      company: job.company_name,
      description: stripHtmlToText(job.description ?? "").slice(0, 3000),
      location: job.candidate_required_location || "Remote",
      workArrangement: "Remote",
      employmentType: job.job_type?.replace(/_/g, "-") || "Full-time",
      salary: job.salary || "",
      originalAnnouncementUrl: job.url,
      officialApplicationUrl: job.url,
      postedAt: job.publication_date ? new Date(job.publication_date) : null,
    }));

    return {
      sourceId: "remotive",
      displayName: "Remotive Public Board",
      category: "job_board",
      accessStatus: "ok",
      statusMessage: `Retrieved ${listings.length} live software roles from Remotive.`,
      listings,
    };
  } catch (err) {
    if (err instanceof RateLimitError) {
      return {
        sourceId: "remotive",
        displayName: "Remotive Public Board",
        category: "job_board",
        accessStatus: "error",
        statusMessage: err.message,
        listings: [],
        error: err.message,
        rateLimitResetAt: err.resetAt,
      };
    }
    const msg = err instanceof Error ? err.message : "Remotive fetch failed";
    return {
      sourceId: "remotive",
      displayName: "Remotive Public Board",
      category: "job_board",
      accessStatus: "error",
      statusMessage: msg,
      listings: [],
      error: msg,
    };
  }
}

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  location: string;
  job_types?: string[];
  created_at?: number;
}

export async function syncArbeitnowBoard(): Promise<SourceAdapterResult> {
  try {
    const res = await fetchWithTimeout(
      "https://www.arbeitnow.com/api/job-board-api?page=1",
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) {
      return {
        sourceId: "arbeitnow",
        displayName: "Arbeitnow Public Board",
        category: "job_board",
        accessStatus: "error",
        statusMessage: `Arbeitnow returned HTTP ${res.status}`,
        listings: [],
        error: `HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { data?: ArbeitnowJob[] };
    const all = Array.isArray(data.data) ? data.data : [];

    const filtered = all
      .filter((j) =>
        /\b(software|frontend|front-end|full[- ]?stack|react|typescript|javascript|developer|engineer|junior|graduate|intern)\b/i.test(
          j.title
        )
      )
      .slice(0, 20);

    const listings: RawDiscoveredListing[] = filtered.map((job) => {
      const description = stripHtmlToText(job.description ?? "").slice(0, 3000);
      return {
        externalId: `arbeitnow-${job.slug}`,
        platform: "arbeitnow",
        title: job.title,
        company: job.company_name,
        description,
        location: job.location || "Unspecified",
        workArrangement: job.remote
          ? "Remote"
          : detectWorkArrangement(job.location, description),
        employmentType: job.job_types?.[0] || "Full-time",
        originalAnnouncementUrl: job.url,
        officialApplicationUrl: job.url,
        postedAt: job.created_at ? new Date(job.created_at * 1000) : null,
      };
    });

    return {
      sourceId: "arbeitnow",
      displayName: "Arbeitnow Public Board",
      category: "job_board",
      accessStatus: "ok",
      statusMessage: `Retrieved ${listings.length} engineering/grad listings from Arbeitnow.`,
      listings,
    };
  } catch (err) {
    if (err instanceof RateLimitError) {
      return {
        sourceId: "arbeitnow",
        displayName: "Arbeitnow Public Board",
        category: "job_board",
        accessStatus: "error",
        statusMessage: err.message,
        listings: [],
        error: err.message,
        rateLimitResetAt: err.resetAt,
      };
    }
    const msg = err instanceof Error ? err.message : "Arbeitnow fetch failed";
    return {
      sourceId: "arbeitnow",
      displayName: "Arbeitnow Public Board",
      category: "job_board",
      accessStatus: "error",
      statusMessage: msg,
      listings: [],
      error: msg,
    };
  }
}
