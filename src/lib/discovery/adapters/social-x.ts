import { stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout, RateLimitError } from "@/lib/discovery/http";
import type { RawDiscoveredListing, SourceAdapterResult } from "@/lib/discovery/types";

interface XSearchResponse {
  data?: Array<{
    id: string;
    text: string;
    author_id?: string;
    created_at?: string;
    entities?: {
      urls?: Array<{ expanded_url?: string; unwound_url?: string }>;
    };
  }>;
  includes?: {
    users?: Array<{ id: string; username: string; name: string }>;
  };
}

const X_HIRING_QUERY =
  '("hiring freshers" OR "off-campus drive" OR "2026 batch hiring" OR "React developer hiring" OR "entry-level software engineer") -is:retweet lang:en';

export async function syncXHiringPosts(): Promise<SourceAdapterResult> {
  const token = process.env.X_BEARER_TOKEN?.trim();
  if (!token) {
    return {
      sourceId: "x",
      displayName: "X (Twitter) Hiring Search",
      category: "social",
      accessStatus: "credentials_required",
      statusMessage:
        "Requires official X API v2 Bearer Token (set X_BEARER_TOKEN in .env). Recent search covers the trailing 7-day window only. Manual X post URL submission is available.",
      listings: [],
    };
  }

  try {
    const params = new URLSearchParams({
      query: X_HIRING_QUERY,
      max_results: "20",
      "tweet.fields": "created_at,author_id,entities",
      expansions: "author_id",
      "user.fields": "username,name",
    });

    const res = await fetchWithTimeout(
      `https://api.twitter.com/2/tweets/search/recent?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return {
        sourceId: "x",
        displayName: "X (Twitter) Hiring Search",
        category: "social",
        accessStatus: "error",
        statusMessage: `X API returned HTTP ${res.status}. ${errText.slice(0, 140)}`,
        listings: [],
        error: `HTTP ${res.status}`,
      };
    }

    const json = (await res.json()) as XSearchResponse;
    const usersById = new Map(
      (json.includes?.users ?? []).map((u) => [u.id, u])
    );

    const listings: RawDiscoveredListing[] = (json.data ?? []).map((tweet) => {
      const user = tweet.author_id ? usersById.get(tweet.author_id) : undefined;
      const handle = user?.username ? `@${user.username}` : "";
      const postUrl = user?.username
        ? `https://x.com/${user.username}/status/${tweet.id}`
        : `https://x.com/i/web/status/${tweet.id}`;

      const expandedUrls = (tweet.entities?.urls ?? [])
        .map((u) => u.unwound_url || u.expanded_url || "")
        .filter((u) => u && !/x\.com|twitter\.com/i.test(u));

      return {
        externalId: `x-${tweet.id}`,
        platform: "x",
        title: tweet.text.split("\n")[0].slice(0, 110),
        company: user?.name || handle || "X Hiring Announcement",
        description: tweet.text,
        location: "See announcement",
        originalAnnouncementUrl: postUrl,
        officialApplicationUrl: expandedUrls[0] || "",
        authorHandle: handle,
        authorName: user?.name || "",
        postedAt: tweet.created_at ? new Date(tweet.created_at) : null,
      };
    });

    return {
      sourceId: "x",
      displayName: "X (Twitter) Hiring Search",
      category: "social",
      accessStatus: "connected",
      statusMessage: `Retrieved ${listings.length} recent public X hiring posts (7-day recent search window).`,
      listings,
    };
  } catch (err) {
    if (err instanceof RateLimitError) {
      return {
        sourceId: "x",
        displayName: "X (Twitter) Hiring Search",
        category: "social",
        accessStatus: "error",
        statusMessage: err.message,
        listings: [],
        error: err.message,
        rateLimitResetAt: err.resetAt,
      };
    }
    const msg = err instanceof Error ? err.message : "X API sync error";
    return {
      sourceId: "x",
      displayName: "X (Twitter) Hiring Search",
      category: "social",
      accessStatus: "error",
      statusMessage: msg,
      listings: [],
      error: msg,
    };
  }
}

/**
 * Inspects a user-submitted public X status URL via Twitter/X public oEmbed endpoint.
 */
export async function inspectManualXUrl(
  postUrl: string
): Promise<Partial<RawDiscoveredListing> | null> {
  try {
    const res = await fetchWithTimeout(
      `https://publish.twitter.com/oembed?omit_script=1&url=${encodeURIComponent(
        postUrl
      )}`,
      { headers: { Accept: "application/json" } },
      6000
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      author_name?: string;
      author_url?: string;
      html?: string;
    };
    const text = stripHtmlToText(data.html || "");
    const handleMatch = data.author_url?.match(/(?:x|twitter)\.com\/([^/?]+)/i);
    return {
      authorName: data.author_name || "",
      authorHandle: handleMatch ? `@${handleMatch[1]}` : "",
      description: text,
    };
  } catch {
    return null;
  }
}
