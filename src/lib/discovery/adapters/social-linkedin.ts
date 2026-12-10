import type { SourceAdapterResult } from "@/lib/discovery/types";

/**
 * LinkedIn adapter strictly respects platform access restrictions:
 * - Never bypasses authentication, CAPTCHAs, or bot controls.
 * - Supports authorized API access when LINKEDIN_ACCESS_TOKEN is configured,
 *   or user-submitted LinkedIn job/post URLs tracked for legitimacy verification.
 */
export async function syncLinkedInSources(): Promise<SourceAdapterResult> {
  const token = process.env.LINKEDIN_ACCESS_TOKEN?.trim();

  if (!token) {
    return {
      sourceId: "linkedin",
      displayName: "LinkedIn Authorized / Manual URL",
      category: "social",
      accessStatus: "access_restricted",
      statusMessage:
        "Automated feed retrieval unavailable: LinkedIn restricts unauthenticated scraping and requires approved partner API access (LINKEDIN_ACCESS_TOKEN). Submit individual public LinkedIn post or job URLs manually to verify and track them.",
      listings: [],
    };
  }

  // Authorized LinkedIn Partner APIs require explicit organization/job-posting scopes.
  // Surface clear configuration status without fabricating posts.
  return {
    sourceId: "linkedin",
    displayName: "LinkedIn Authorized / Manual URL",
    category: "social",
    accessStatus: "access_restricted",
    statusMessage:
      "LINKEDIN_ACCESS_TOKEN detected, but LinkedIn Job Search APIs require Partner Program approval. Manual LinkedIn URL submission remains active.",
    listings: [],
  };
}
