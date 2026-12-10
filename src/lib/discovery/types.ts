import type { DiscoveryPlatform } from "@/types/kokomi";

export interface RawDiscoveredListing {
  externalId: string;
  platform: DiscoveryPlatform;
  title: string;
  company: string;
  description: string;
  category?: string;
  location: string;
  workArrangement?: "Remote" | "Hybrid" | "On-site" | "Unspecified";
  employmentType?: string;
  salary?: string;
  originalAnnouncementUrl: string;
  officialApplicationUrl?: string;
  companyCareerUrl?: string;
  authorHandle?: string;
  authorName?: string;
  postedAt?: Date | null;
  expiresAt?: Date | null;
  isOfficialAts?: boolean;
  isOfficialCareerSite?: boolean;
  watchlistCompanyId?: string;
}

export interface WatchlistSyncNote {
  companyId: string;
  lastStatus: string;
  lastNote: string;
}

export interface SourceAdapterResult {
  sourceId: DiscoveryPlatform;
  displayName: string;
  category: "social" | "company_career" | "ats" | "job_board";
  accessStatus:
    | "connected"
    | "credentials_required"
    | "access_restricted"
    | "error"
    | "ok";
  statusMessage: string;
  listings: RawDiscoveredListing[];
  watchlistUpdates?: WatchlistSyncNote[];
  error?: string;
  rateLimitResetAt?: Date | null;
  /** Boards/companies whose full current feed was retrieved (used to detect closed vacancies). */
  completeBoardTokens?: Array<{ platform: DiscoveryPlatform; companyName: string }>;
}
