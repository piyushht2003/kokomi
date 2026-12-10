"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  FileCheck2,
  Filter,
  Globe,
  MapPin,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSelect } from "@/components/ui/filter-select";
import { JobCardSkeleton } from "@/components/ui/skeleton";
import { FresherRadarPanel } from "@/components/discovery/fresher-radar-panel";
import { OpportunityCard } from "@/components/discovery/opportunity-card";
import { SourcesSchedulePanel } from "@/components/discovery/sources-schedule-panel";
import { WatchlistPanel } from "@/components/discovery/watchlist-panel";
import { useKokomi } from "@/context/kokomi-context";
import type { DiscoveryPlatform } from "@/types/kokomi";

type DiscoverViewTab =
  | "all"
  | "radar"
  | "official"
  | "saved"
  | "watchlist"
  | "sources";

const OFFICIAL_PLATFORMS = new Set<DiscoveryPlatform>([
  "company_career",
  "greenhouse",
  "lever",
  "ashby",
  "amazon_jobs",
]);

function DiscoverWorkspace() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("tab") as DiscoverViewTab | null;

  const {
    profile,
    profileLoaded,
    discoveryData,
    discoveryLoaded,
    syncingDiscovery,
    reverifyingDiscovery,
    runDiscoverySync,
    reverifyDiscovery,
  } = useKokomi();

  const [userTab, setUserTab] = useState<DiscoverViewTab | null>(null);
  const [showExcludedAudit, setShowExcludedAudit] = useState(false);
  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [workArrangement, setWorkArrangement] = useState<
    "All" | "Remote" | "Hybrid" | "On-site"
  >("All");
  const [experienceFilter, setExperienceFilter] = useState<
    "all" | "fresher" | "1_3" | "3_plus"
  >("all");
  const [batchFilter, setBatchFilter] = useState<
    "all" | "2025" | "2026" | "2027"
  >("all");
  const [salaryFilter, setSalaryFilter] = useState<"all" | "with_salary">(
    "all"
  );
  const [platformFilter, setPlatformFilter] = useState<"all" | DiscoveryPlatform>(
    "all"
  );
  const [deadlineFilter, setDeadlineFilter] = useState<"all" | "has_deadline">(
    "all"
  );
  const [sortBy, setSortBy] = useState<
    "discovered" | "posted" | "relevance" | "deadline"
  >("relevance");

  const radarVisibility = discoveryData?.radarVisibility;
  const showRadarTab =
    radarVisibility?.status === "visible" ||
    radarVisibility?.status === "needs_confirmation";

  const resolvedTab: DiscoverViewTab = (() => {
    const candidate = userTab ?? initialParam ?? "all";
    if (candidate === "radar" && !showRadarTab) return "all";
    return candidate;
  })();

  const opportunities = useMemo(
    () => discoveryData?.opportunities ?? [],
    [discoveryData]
  );

  const savedOpportunities = useMemo(
    () => discoveryData?.savedOpportunities ?? [],
    [discoveryData]
  );

  const excludedOpportunities = useMemo(
    () => discoveryData?.excludedOpportunities ?? [],
    [discoveryData]
  );

  const unreadAlerts = (discoveryData?.alerts ?? []).filter(
    (a) => !a.isRead
  ).length;

  const profileIncompleteForMatching =
    profileLoaded &&
    (!profile.experienceConfirmed ||
      (profile.skills.filter((s) => s.confirmed).length === 0 &&
        (!profile.jobPreferences.confirmed ||
          profile.jobPreferences.preferredTitles.length === 0)));

  const activeBaseList =
    resolvedTab === "saved" ? savedOpportunities : opportunities;

  const filteredOpportunities = useMemo(() => {
    const q = query.trim().toLowerCase();
    const locQ = locationFilter.trim().toLowerCase();

    return activeBaseList
      .filter((opp) => {
        if (
          resolvedTab === "official" &&
          !OFFICIAL_PLATFORMS.has(opp.originalPlatform)
        ) {
          return false;
        }
        if (resolvedTab === "radar" && !opp.isFresherDrive) {
          return false;
        }

        if (
          workArrangement !== "All" &&
          opp.workArrangement !== workArrangement
        ) {
          return false;
        }

        if (experienceFilter === "fresher") {
          const isEntry =
            opp.isFresherDrive ||
            (opp.minYearsExperience !== null && opp.minYearsExperience <= 1);
          if (!isEntry) return false;
        } else if (experienceFilter === "1_3") {
          if (
            opp.minYearsExperience === null ||
            opp.minYearsExperience < 1 ||
            opp.minYearsExperience > 3
          ) {
            return false;
          }
        } else if (experienceFilter === "3_plus") {
          if (opp.minYearsExperience === null || opp.minYearsExperience < 3) {
            return false;
          }
        }

        if (
          batchFilter !== "all" &&
          !opp.eligibleBatches.includes(batchFilter)
        ) {
          return false;
        }

        if (salaryFilter === "with_salary" && !opp.salary) {
          return false;
        }

        if (
          platformFilter !== "all" &&
          opp.originalPlatform !== platformFilter &&
          !opp.sourceReferences.some((r) => r.platform === platformFilter)
        ) {
          return false;
        }

        if (
          deadlineFilter === "has_deadline" &&
          !opp.expiresAt &&
          !opp.registrationWindow
        ) {
          return false;
        }

        if (locQ && !opp.location.toLowerCase().includes(locQ)) {
          return false;
        }

        if (q) {
          const haystack = [
            opp.title,
            opp.company,
            opp.description,
            opp.fresherCampaignName,
            ...opp.requiredSkills,
            ...opp.preferredSkills,
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "discovered") {
          return b.discoveredAt.localeCompare(a.discoveredAt);
        }
        if (sortBy === "posted") {
          return (b.postedAt || b.discoveredAt).localeCompare(
            a.postedAt || a.discoveredAt
          );
        }
        if (sortBy === "deadline") {
          const da = a.expiresAt || "9999-12-31";
          const db = b.expiresAt || "9999-12-31";
          return da.localeCompare(db);
        }
        return b.relevanceScore - a.relevanceScore;
      });
  }, [
    activeBaseList,
    batchFilter,
    deadlineFilter,
    experienceFilter,
    locationFilter,
    platformFilter,
    query,
    resolvedTab,
    salaryFilter,
    sortBy,
    workArrangement,
  ]);

  const resetFilters = () => {
    setQuery("");
    setLocationFilter("");
    setWorkArrangement("All");
    setExperienceFilter("all");
    setBatchFilter("all");
    setSalaryFilter("all");
    setPlatformFilter("all");
    setDeadlineFilter("all");
  };

  const isListingTab =
    resolvedTab === "all" ||
    resolvedTab === "official" ||
    resolvedTab === "saved";

  const counts = discoveryData?.counts ?? {
    all: 0,
    fresherRadar: 0,
    official: 0,
    saved: 0,
    verified: 0,
    needsVerification: 0,
    suspicious: 0,
    totalDiscovered: 0,
    excluded: 0,
  };

  const breakdown = discoveryData?.exclusionSummary?.reasonsBreakdown;

  return (
    <div className="space-y-6">
      <PageHeader
        meta={
          <>
            <Badge tone="success" mono>
              {counts.all} qualified India / remote-India matches
            </Badge>
            <Badge tone="muted" mono>
              {counts.totalDiscovered} total scanned · {counts.excluded} filtered out
            </Badge>
          </>
        }
        title="Discover Jobs"
        subtitle="Personalized strict feed: only verified, open opportunities matching your confirmed profile and Indian location or explicit India-remote eligibility."
        actions={
          <>
            <button
              type="button"
              disabled={reverifyingDiscovery || syncingDiscovery}
              onClick={() => void reverifyDiscovery()}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
            >
              <ShieldCheck
                className={`h-3.5 w-3.5 ${reverifyingDiscovery ? "animate-pulse" : ""}`}
              />
              {reverifyingDiscovery ? "Checking URLs..." : "Re-verify open links"}
            </button>
            <button
              type="button"
              onClick={() => setUserTab("sources")}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
            >
              <Bell className="h-3.5 w-3.5" />
              Sources
              {unreadAlerts > 0 && (
                <Badge tone="warning" mono>
                  {unreadAlerts}
                </Badge>
              )}
            </button>
            <button
              type="button"
              disabled={syncingDiscovery}
              onClick={() => void runDiscoverySync()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingDiscovery ? "animate-spin" : ""}`}
              />
              {syncingDiscovery ? "Syncing sources..." : "Refresh now"}
            </button>
          </>
        }
      />

      {/* Profile Readiness Banner when strict qualification cannot match yet */}
      {profileIncompleteForMatching && (
        <Card className="flex flex-col gap-3 border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-semibold text-[var(--status-warning-fg)]">
              Confirm your Resume &amp; Profile to unlock strict job matching
            </p>
            <p className="text-[var(--fg-secondary)]">
              KOKOMI never shows generic or unverified listings. Confirm your
              years of experience, technical skills, preferred target titles,
              and preferred cities in India first.
            </p>
          </div>
          <Link
            href="/resume"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3.5 py-2 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Complete Resume &amp; Profile
          </Link>
        </Card>
      )}

      {/* Primary View Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-primary)] pb-3">
        {(
          [
            { id: "all", label: "Qualified Matches", count: counts.all },
            ...(showRadarTab
              ? [
                  {
                    id: "radar" as const,
                    label: "Fresher Hiring Radar",
                    count:
                      radarVisibility?.status === "visible"
                        ? counts.fresherRadar
                        : undefined,
                    icon: Radar,
                  },
                ]
              : []),
            {
              id: "official",
              label: "Official Portals",
              count: counts.official,
            },
            { id: "saved", label: "Saved Jobs", count: counts.saved },
            {
              id: "watchlist",
              label: "Watchlist",
              count: discoveryData?.watchlist.length,
              icon: Building2,
            },
            {
              id: "sources",
              label: "Sources & Schedule",
              icon: Globe,
            },
          ] as Array<{
            id: DiscoverViewTab;
            label: string;
            count?: number;
            icon?: React.ComponentType<{ className?: string }>;
          }>
        ).map((tab) => {
          const active = resolvedTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setUserTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="font-mono text-[11px] tabular-nums opacity-75">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filters & Sorting Bar */}
      {isListingTab && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-secondary)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search qualified title, company, or skill..."
                aria-label="Search opportunities"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] pl-9 pr-3 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:border-[var(--fg-primary)] focus:outline-none"
              />
            </div>

            <div className="relative w-full lg:w-52">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-secondary)]" />
              <input
                type="search"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="Filter Indian city / remote..."
                aria-label="Filter by location"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] pl-8 pr-3 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:border-[var(--fg-primary)] focus:outline-none"
              />
            </div>

            <div className="inline-flex shrink-0 items-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-0.5">
              {(["All", "Remote", "Hybrid", "On-site"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWorkArrangement(mode)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    workArrangement === mode
                      ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                      : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={experienceFilter}
              onChange={(val) => setExperienceFilter(val)}
              ariaLabel="Filter by experience"
              options={[
                { value: "all", label: "All experience" },
                { value: "fresher", label: "0–1 yrs / Fresher" },
                { value: "1_3", label: "1–3 yrs" },
                { value: "3_plus", label: "3+ yrs" },
              ]}
            />
            <FilterSelect
              value={batchFilter}
              onChange={(val) => setBatchFilter(val)}
              ariaLabel="Filter by graduation batch"
              options={[
                { value: "all", label: "All batches" },
                { value: "2025", label: "2025 batch" },
                { value: "2026", label: "2026 batch" },
                { value: "2027", label: "2027 batch" },
              ]}
            />
            <FilterSelect
              value={salaryFilter}
              onChange={(val) => setSalaryFilter(val)}
              ariaLabel="Filter by salary"
              options={[
                { value: "all", label: "Any salary" },
                { value: "with_salary", label: "Salary disclosed" },
              ]}
            />
            <FilterSelect
              value={platformFilter}
              onChange={(val) => setPlatformFilter(val)}
              ariaLabel="Filter by source platform"
              options={[
                { value: "all", label: "All official sources" },
                { value: "amazon_jobs", label: "Amazon Jobs" },
                { value: "greenhouse", label: "Greenhouse" },
                { value: "lever", label: "Lever" },
                { value: "ashby", label: "Ashby" },
                { value: "company_career", label: "Company Career" },
              ]}
            />
            <FilterSelect
              value={deadlineFilter}
              onChange={(val) => setDeadlineFilter(val)}
              ariaLabel="Filter by deadline"
              options={[
                { value: "all", label: "Any deadline" },
                { value: "has_deadline", label: "Deadline listed" },
              ]}
            />
            <FilterSelect
              value={sortBy}
              onChange={(val) => setSortBy(val)}
              ariaLabel="Sort opportunities"
              leadingIcon={SlidersHorizontal}
              options={[
                { value: "relevance", label: "Sort: Relevance" },
                { value: "discovered", label: "Sort: Recently discovered" },
                { value: "posted", label: "Sort: Recently posted" },
                { value: "deadline", label: "Sort: Deadline" },
              ]}
            />
          </div>
        </Card>
      )}

      {/* Strict Backend Exclusion Audit Summary */}
      {isListingTab && discoveryLoaded && counts.excluded > 0 && (
        <Card className="p-4">
          <button
            type="button"
            onClick={() => setShowExcludedAudit((v) => !v)}
            className="flex w-full items-center justify-between gap-3 text-left text-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-[var(--fg-secondary)]" />
              <span className="font-medium text-[var(--fg-primary)]">
                Strict feed policy excluded {counts.excluded} of{" "}
                {counts.totalDiscovered} discovered listings
              </span>
              {breakdown && (
                <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                  ({breakdown.outsideIndiaOrRemoteRestricted} outside India/remote-restricted ·{" "}
                  {breakdown.unverifiedSource} unverified ·{" "}
                  {breakdown.suspiciousFlagged} suspicious ·{" "}
                  {breakdown.eligibilityMismatch} ineligible)
                </span>
              )}
            </div>
            {showExcludedAudit ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--fg-secondary)]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--fg-secondary)]" />
            )}
          </button>

          {showExcludedAudit && (
            <div className="mt-3 space-y-2 border-t border-[var(--border-primary)] pt-3">
              <p className="text-[11px] text-[var(--fg-secondary)]">
                These listings were filtered out on the backend and never enter
                your normal opportunity feed:
              </p>
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {excludedOpportunities.slice(0, 40).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--fg-primary)]">
                        {item.company} · {item.title}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-[var(--fg-secondary)]">
                        [{item.location || "Unspecified"} · {item.verificationStatus}]
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--status-danger-fg)]">
                      {item.exclusionReasons[0]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Content Views */}
      {!discoveryLoaded || syncingDiscovery ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <JobCardSkeleton />
          <JobCardSkeleton />
          <JobCardSkeleton />
          <JobCardSkeleton />
        </div>
      ) : resolvedTab === "radar" && radarVisibility ? (
        <FresherRadarPanel
          visibility={radarVisibility}
          opportunities={opportunities.filter((o) => o.isFresherDrive)}
          watchlist={discoveryData?.watchlist ?? []}
          onSync={() => void runDiscoverySync()}
          syncing={syncingDiscovery}
        />
      ) : resolvedTab === "watchlist" ? (
        <WatchlistPanel watchlist={discoveryData?.watchlist ?? []} />
      ) : resolvedTab === "sources" ? (
        <SourcesSchedulePanel
          sources={discoveryData?.sources ?? []}
          schedule={
            discoveryData?.schedule ?? {
              scheduleEnabled: false,
              intervalMinutes: 60,
              lastRunAt: null,
            }
          }
          alerts={discoveryData?.alerts ?? []}
          onSyncSource={(id) => void runDiscoverySync([id])}
          syncing={syncingDiscovery}
        />
      ) : activeBaseList.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={
            resolvedTab === "saved"
              ? "No saved opportunities yet"
              : counts.totalDiscovered === 0
                ? "No sources synced yet"
                : "No opportunities passed every strict check"
          }
          description={
            resolvedTab === "saved"
              ? "Bookmark qualified roles from your feed to prepare applications."
              : counts.totalDiscovered === 0
                ? "Run a live sync across official ATS boards and Amazon India to discover verified openings."
                : `${counts.totalDiscovered} raw listings were scanned and ${counts.excluded} were filtered out (outside India/non-India remote, unverified, suspicious, or incomplete profile). Review Resume & Profile or expand your preferred Indian locations.`
          }
          actionLabel={
            resolvedTab === "saved"
              ? "Browse Qualified Matches"
              : counts.totalDiscovered === 0
                ? "Sync sources now"
                : "Update Resume & Profile"
          }
          actionHref={
            resolvedTab === "saved"
              ? "/discover"
              : counts.totalDiscovered > 0
                ? "/resume"
                : undefined
          }
          onAction={
            resolvedTab !== "saved" && counts.totalDiscovered === 0
              ? () => void runDiscoverySync()
              : undefined
          }
        />
      ) : filteredOpportunities.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No qualified opportunities match these search filters"
          description="Reset your search or city filters to inspect all verified matches."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredOpportunities.map((opp) => (
            <OpportunityCard key={opp.id} opportunity={opp} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function DiscoverJobsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <JobCardSkeleton />
          <JobCardSkeleton />
        </div>
      }
    >
      <DiscoverWorkspace />
    </Suspense>
  );
}
