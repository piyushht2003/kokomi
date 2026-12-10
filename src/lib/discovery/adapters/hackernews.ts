import { detectWorkArrangement, stripHtmlToText } from "@/lib/discovery/extractors";
import { fetchWithTimeout } from "@/lib/discovery/http";
import type { RawDiscoveredListing, SourceAdapterResult } from "@/lib/discovery/types";

interface HnItem {
  id: number;
  type?: string;
  by?: string;
  time?: number;
  title?: string;
  text?: string;
  kids?: number[];
  deleted?: boolean;
  dead?: boolean;
}

function parseHnHeaderLine(firstLine: string): {
  company: string;
  title: string;
  location: string;
} {
  const parts = firstLine
    .split("|")
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    const company = parts[0].slice(0, 80);
    const title =
      parts.find((p, i) =>
        i > 0 &&
        !/^(remote|hybrid|onsite|on-site|full-time|part-time|visa|sf|nyc|london|us|eu)/i.test(
          p
        )
      ) || parts[1];
    const location =
      parts.find(
        (p, i) =>
          i > 0 &&
          p !== title &&
          /(remote|hybrid|onsite|sf|new york|london|berlin|india|usa|eu|austin|seattle|san francisco)/i.test(
            p
          )
      ) || "See announcement";
    return {
      company,
      title: title.slice(0, 120),
      location: location.slice(0, 80),
    };
  }

  return {
    company: firstLine.slice(0, 60) || "Startup (HN Hiring)",
    title: "Software / Product Engineer (HN Announcement)",
    location: "See announcement",
  };
}

export async function syncHackerNewsHiring(): Promise<SourceAdapterResult> {
  try {
    const userRes = await fetchWithTimeout(
      "https://hacker-news.firebaseio.com/v0/user/whoishiring.json"
    );
    if (!userRes.ok) {
      return {
        sourceId: "hackernews",
        displayName: "Hacker News Who is Hiring",
        category: "social",
        accessStatus: "error",
        statusMessage: `HN Firebase API returned HTTP ${userRes.status}`,
        listings: [],
        error: `HTTP ${userRes.status}`,
      };
    }

    const userData = (await userRes.json()) as { submitted?: number[] };
    const recentIds = (userData.submitted ?? []).slice(0, 8);

    let hiringThread: HnItem | null = null;
    for (const id of recentIds) {
      const itemRes = await fetchWithTimeout(
        `https://hacker-news.firebaseio.com/v0/item/${id}.json`
      );
      if (!itemRes.ok) continue;
      const item = (await itemRes.json()) as HnItem;
      if (item?.title && /who is hiring\?/i.test(item.title)) {
        hiringThread = item;
        break;
      }
    }

    if (!hiringThread || !Array.isArray(hiringThread.kids)) {
      return {
        sourceId: "hackernews",
        displayName: "Hacker News Who is Hiring",
        category: "social",
        accessStatus: "ok",
        statusMessage: "No active Who is Hiring thread located.",
        listings: [],
      };
    }

    const topCommentIds = hiringThread.kids.slice(0, 24);
    const commentResults = await Promise.allSettled(
      topCommentIds.map(async (cid) => {
        const res = await fetchWithTimeout(
          `https://hacker-news.firebaseio.com/v0/item/${cid}.json`,
          {},
          7000
        );
        if (!res.ok) return null;
        return (await res.json()) as HnItem;
      })
    );

    const listings: RawDiscoveredListing[] = [];
    for (const settled of commentResults) {
      if (settled.status !== "fulfilled" || !settled.value) continue;
      const comment = settled.value;
      if (comment.deleted || comment.dead || !comment.text) continue;

      const plain = stripHtmlToText(comment.text);
      const firstLine = plain.split("\n")[0]?.trim() || "";
      if (firstLine.length < 6) continue;

      const { company, title, location } = parseHnHeaderLine(firstLine);
      const postUrl = `https://news.ycombinator.com/item?id=${comment.id}`;
      const urls = plain.match(/https?:\/\/[^\s)<>]+/gi) ?? [];
      const applyUrl =
        urls.find((u) => !/news\.ycombinator\.com/i.test(u)) || "";

      listings.push({
        externalId: `hn-${comment.id}`,
        platform: "hackernews",
        title,
        company,
        description: plain.slice(0, 2500),
        location,
        workArrangement: detectWorkArrangement(location, plain),
        employmentType: /\bcontract/i.test(plain) ? "Contract" : "Full-time",
        originalAnnouncementUrl: postUrl,
        officialApplicationUrl: applyUrl,
        authorHandle: comment.by || "",
        authorName: comment.by ? `hn:${comment.by}` : "",
        postedAt: comment.time ? new Date(comment.time * 1000) : null,
      });
    }

    return {
      sourceId: "hackernews",
      displayName: "Hacker News Who is Hiring",
      category: "social",
      accessStatus: "ok",
      statusMessage: `Retrieved ${listings.length} founder/recruiter posts from "${hiringThread.title}".`,
      listings,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "HN fetch error";
    return {
      sourceId: "hackernews",
      displayName: "Hacker News Who is Hiring",
      category: "social",
      accessStatus: "error",
      statusMessage: msg,
      listings: [],
      error: msg,
    };
  }
}
