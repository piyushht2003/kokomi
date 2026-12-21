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
import { OpportunityDetailPanel } from "@/components/discovery/opportunity-detail-panel";
import { SourcesSchedulePanel } from "@/components/discovery/sources-schedule-panel";
import { WatchlistPanel } from "@/components/discovery/watchlist-panel";
import { useKokomi } from "@/context/kokomi-context";
import type { DiscoveredOpportunity, DiscoveryPlatform } from "@/types/kokomi";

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
  const initialJobParam = searchParams.get("job");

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
  const [selectedId, setSelectedId] = useState<string | null>(initialJobParam);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(
    Boolean(initialJobParam)
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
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

  const effectiveSelectedId = useMemo(() => {
    if (
      selectedId &&
      filteredOpportunities.some((opp) => opp.id === selectedId)
    ) {
      return selectedId;
    }
    return filteredOpportunities[0]?.id ?? null;
  }, [filteredOpportunities, selectedId]);

  const activeAdvancedFilterCount = [
    experienceFilter !== "all",
    batchFilter !== "all",
    salaryFilter !== "all",
    platformFilter !== "all",
    deadlineFilter !== "all",
    sortBy !== "relevance",
  ].filter(Boolean).length;

  const resetFilters = () => {
    setQuery("");
    setLocationFilter("");
    setWorkArrangement("All");
    setExperienceFilter("all");
    setBatchFilter("all");
    setSalaryFilter("all");
    setPlatformFilter("all");
    setDeadlineFilter("all");
    setSortBy("relevance");
  };

  const handleSelectOpportunity = (opp: DiscoveredOpportunity) => {
    setSelectedId(opp.id);
    setMobileDetailOpen(true);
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
    <div className="min-w-0 space-y-5">
      <PageHeader
        meta={
          <>
            <Badge tone="success" mono>
              {counts.all} qualified India / remote-India matches
            </Badge>
            <Badge tone="muted" mono>
              {counts.totalDiscovered} scanned · {counts.excluded} filtered
            </Badge>
          </>
        }
        title="Discover Jobs"
        subtitle="Split-screen discovery workspace: browse verified opportunities on the left, inspect fit, recruiter evidence, and application prep on the right."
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
              onClick={() => {
                setUserTab("sources");
                setMobileDetailOpen(false);
              }}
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
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-fg)] shadow-sm transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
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
          <div className="min-w-0 space-y-1">
            <p className="font-semibold text-[var(--status-warning-fg)]">
              Confirm your Resume &amp; Profile to unlock strict job matching
            </p>
            <p className="text-[var(--fg-secondary)]">
              KOKOMI filters strictly against your confirmed years of
              experience, technical skills, preferred target titles, and
              preferred Indian cities.
            </p>
          </div>
          <Link
            href="/resume"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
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
              onClick={() => {
                setUserTab(tab.id);
                setMobileDetailOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[var(--border-rail)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] ring-1 ring-[var(--border-rail)]"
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

      {/* Compact Filters Strip for Split Workspace */}
      {isListingTab && (
        <Card className="space-y-3 p-3.5">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-secondary)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, company, or skill..."
                aria-label="Search opportunities"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] pl-9 pr-3 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div className="relative w-full lg:w-48">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-secondary)]" />
              <input
                type="search"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="Indian city / remote..."
                aria-label="Filter by location"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] pl-8 pr-3 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div className="inline-flex shrink-0 flex-wrap items-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-0.5">
              {(["All", "Remote", "Hybrid", "On-site"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWorkArrangement(mode)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    workArrangement === mode
                      ? "bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                      : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeAdvancedFilterCount > 0 && (
                <span className="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--accent-fg)]">
                  {activeAdvancedFilterCount}
                </span>
              )}
              {filtersOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-[var(--fg-secondary)]" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-[var(--fg-secondary)]" />
              )}
            </button>
          </div>

          {filtersOpen && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-primary)] pt-3">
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
                options={[
                  { value: "relevance", label: "Sort: Relevance" },
                  { value: "discovered", label: "Sort: Recently discovered" },
                  { value: "posted", label: "Sort: Recently posted" },
                  { value: "deadline", label: "Sort: Deadline" },
                ]}
              />
              {(activeAdvancedFilterCount > 0 ||
                query ||
                locationFilter ||
                workArrangement !== "All") && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-auto text-xs font-medium text-[var(--accent-soft-fg)] hover:underline"
                >
                  Reset all
                </button>
              )}
            </div>
          )}

          {discoveryLoaded && counts.excluded > 0 && (
            <div className="border-t border-[var(--border-primary)] pt-2.5">
              <button
                type="button"
                onClick={() => setShowExcludedAudit((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left text-xs"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Filter className="h-3.5 w-3.5 shrink-0 text-[var(--fg-secondary)]" />
                  <span className="font-medium text-[var(--fg-primary)]">
                    Strict feed filtered out {counts.excluded} of{" "}
                    {counts.totalDiscovered} scanned roles
                  </span>
                  {breakdown && (
                    <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                      ({breakdown.outsideIndiaOrRemoteRestricted} non-India ·{" "}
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
                <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {excludedOpportunities.slice(0, 40).map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-[var(--fg-primary)]">
                          {item.company} · {item.title}
                        </span>
                        <span className="ml-2 font-mono text-[11px] text-[var(--fg-secondary)]">
                          [{item.location || "Unspecified"} ·{" "}
                          {item.verificationStatus}]
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[var(--status-danger-fg)]">
                        {item.exclusionReasons[0]}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Main Content Views */}
      {!discoveryLoaded || syncingDiscovery ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(320px,390px)_minmax(0,1fr)]">
          <div className="space-y-3">
            <JobCardSkeleton />
            <JobCardSkeleton />
            <JobCardSkeleton />
          </div>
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
              ? "Bookmark qualified roles from your feed to inspect and prepare applications here."
              : counts.totalDiscovered === 0
                ? "Run a live sync across official ATS boards and Amazon India to discover verified openings."
                : `${counts.totalDiscovered} raw listings were scanned and ${counts.excluded} were filtered out. Review Resume & Profile or expand your preferred Indian locations.`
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
        /* Responsive Split-Screen Master-Detail Workspace */
        <div className="grid grid-cols-1 gap-5 lg:h-[calc(100dvh-270px)] lg:min-h-[480px] lg:grid-cols-[minmax(320px,390px)_minmax(0,1fr)]">
          {/* Left Pane: Selectable Job List (Hidden on mobile when detail view is open) */}
          <section
            aria-label="Job list"
            className={`min-w-0 space-y-2.5 lg:flex lg:h-full lg:flex-col lg:overflow-hidden ${
              mobileDetailOpen ? "hidden lg:flex" : "block"
            }`}
          >
            <div className="flex items-center justify-between px-1 text-[11.5px] font-medium text-[var(--fg-secondary)]">
              <span>
                {filteredOpportunities.length} qualifying role
                {filteredOpportunities.length === 1 ? "" : "s"}
              </span>
              <span className="font-mono text-[10.5px]">Sorted by {sortBy}</span>
            </div>
            <div className="min-w-0 space-y-2.5 lg:flex-1 lg:overflow-y-auto lg:pr-1.5">
              {filteredOpportunities.map((opp) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  variant="split"
                  selected={opp.id === effectiveSelectedId}
                  onSelect={handleSelectOpportunity}
                />
              ))}
            </div>
          </section>

          {/* Right Pane: Selected Job Detail Panel (Mobile full view with Back button, Desktop side-by-side) */}
          <section
            aria-label="Selected job details"
            className={`min-w-0 lg:block lg:h-full lg:overflow-y-auto lg:pr-1 ${
              mobileDetailOpen ? "block" : "hidden lg:block"
            }`}
          >
            <OpportunityDetailPanel
              opportunityId={effectiveSelectedId}
              embedded
              onBack={() => setMobileDetailOpen(false)}
            />
          </section>
        </div>
      )}
    </div>
  );
}

export default function DiscoverJobsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(320px,390px)_minmax(0,1fr)]">
          <div className="space-y-3">
            <JobCardSkeleton />
            <JobCardSkeleton />
          </div>
          <JobCardSkeleton />
        </div>
      }
    >
      <DiscoverWorkspace />
    </Suspense>
  );
}
