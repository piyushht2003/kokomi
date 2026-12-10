import { fetchWithTimeout, RateLimitError } from "@/lib/discovery/http";
import type { RawDiscoveredListing, SourceAdapterResult } from "@/lib/discovery/types";

interface RedditSearchResponse {
  data?: {
    children?: Array<{
      data?: {
        id: string;
        title: string;
        selftext?: string;
        author?: string;
        subreddit?: string;
        permalink: string;
        url?: string;
        created_utc?: number;
      };
    }>;
  };
}

export async function syncRedditHiringPosts(): Promise<SourceAdapterResult> {
  const clientId = process.env.REDDIT_CLIENT_ID?.trim();
  const clientSecret = process.env.REDDIT_CLIENT_SECRET?.trim();
  const userAgent =
    process.env.REDDIT_USER_AGENT?.trim() || "kokomi-personal-discovery/1.0";

  if (!clientId || !clientSecret) {
    return {
      sourceId: "reddit",
      displayName: "Reddit OAuth Communities",
      category: "social",
      accessStatus: "credentials_required",
      statusMessage:
        "Requires authorized Reddit OAuth credentials (REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET in .env). Non-commercial personal use only. Manual Reddit post URL submission is available.",
      listings: [],
    };
  }

  try {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetchWithTimeout(
      "https://www.reddit.com/api/v1/access_token",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": userAgent,
        },
        body: "grant_type=client_credentials",
      }
    );

    if (!tokenRes.ok) {
      return {
        sourceId: "reddit",
        displayName: "Reddit OAuth Communities",
        category: "social",
        accessStatus: "error",
        statusMessage: `Reddit OAuth token request failed (HTTP ${tokenRes.status}).`,
        listings: [],
        error: `OAuth HTTP ${tokenRes.status}`,
      };
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return {
        sourceId: "reddit",
        displayName: "Reddit OAuth Communities",
        category: "social",
        accessStatus: "error",
        statusMessage: "Reddit OAuth response did not contain an access token.",
        listings: [],
        error: "Missing access_token",
      };
    }

    const searchUrl =
      "https://oauth.reddit.com/r/developersIndia+cscareerquestions+forhire+hiring/search?q=hiring+OR+referral+OR+off-campus+OR+fresher&restrict_sr=1&sort=new&t=week&limit=25";
    const searchRes = await fetchWithTimeout(searchUrl, {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        "User-Agent": userAgent,
        Accept: "application/json",
      },
    });

    if (!searchRes.ok) {
      return {
        sourceId: "reddit",
        displayName: "Reddit OAuth Communities",
        category: "social",
        accessStatus: "error",
        statusMessage: `Reddit OAuth search returned HTTP ${searchRes.status}.`,
        listings: [],
        error: `Search HTTP ${searchRes.status}`,
      };
    }

    const json = (await searchRes.json()) as RedditSearchResponse;
    const listings: RawDiscoveredListing[] = [];

    for (const child of json.data?.children ?? []) {
      const post = child.data;
      if (!post) continue;
      const body = post.selftext || "";
      const postUrl = `https://www.reddit.com${post.permalink}`;
      const urls = body.match(/https?:\/\/[^\s)<>]+/gi) ?? [];
      const applyUrl =
        urls.find((u) => !/reddit\.com|redd\.it/i.test(u)) ||
        (post.url && !/reddit\.com/i.test(post.url) ? post.url : "");

      listings.push({
        externalId: `reddit-${post.id}`,
        platform: "reddit",
        title: post.title.slice(0, 140),
        company: post.subreddit ? `r/${post.subreddit} Post` : "Reddit Hiring",
        description: body.slice(0, 3000),
        location: "See post",
        originalAnnouncementUrl: postUrl,
        officialApplicationUrl: applyUrl,
        authorHandle: post.author ? `u/${post.author}` : "",
        postedAt: post.created_utc ? new Date(post.created_utc * 1000) : null,
      });
    }

    return {
      sourceId: "reddit",
      displayName: "Reddit OAuth Communities",
      category: "social",
      accessStatus: "connected",
      statusMessage: `Retrieved ${listings.length} recent hiring/referral posts via Reddit OAuth API.`,
      listings,
    };
  } catch (err) {
    if (err instanceof RateLimitError) {
      return {
        sourceId: "reddit",
        displayName: "Reddit OAuth Communities",
        category: "social",
        accessStatus: "error",
        statusMessage: err.message,
        listings: [],
        error: err.message,
        rateLimitResetAt: err.resetAt,
      };
    }
    const msg = err instanceof Error ? err.message : "Reddit sync failed";
    return {
      sourceId: "reddit",
      displayName: "Reddit OAuth Communities",
      category: "social",
      accessStatus: "error",
      statusMessage: msg,
      listings: [],
      error: msg,
    };
  }
}
