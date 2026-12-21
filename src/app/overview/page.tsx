"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Compass,
  FileCheck2,
  Mail,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OpportunityCard } from "@/components/discovery/opportunity-card";
import { KOKOMI_BRAND } from "@/lib/design-tokens";
import { useKokomi } from "@/context/kokomi-context";

export default function DashboardPage() {
  const {
    profile,
    profileLoaded,
    discoveryData,
    discoveryLoaded,
    syncingDiscovery,
    runDiscoverySync,
    trackedApplications,
    updateTrackedApplication,
    outreach,
  } = useKokomi();

  const firstName = profile.fullName.trim().split(" ")[0] || "";
  const opportunities = useMemo(
    () => discoveryData?.opportunities ?? [],
    [discoveryData]
  );

  const rankedOpportunities = useMemo(() => {
    return [...opportunities]
      .filter((o) => o.isActive)
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  }, [opportunities]);

  const exclusionSummary = discoveryData?.exclusionSummary;
  const activeApps = trackedApplications.filter((a) => a.status !== "Rejected");
  const pendingFollowUps = trackedApplications
    .filter(
      (a) =>
        Boolean(a.followUpDate) && !a.followUpDone && a.status !== "Rejected"
    )
    .sort((a, b) => (a.followUpDate || "").localeCompare(b.followUpDate || ""));
  const pendingDrafts = outreach.filter((d) => d.status === "draft");
  const unreadAlerts = (discoveryData?.alerts ?? []).filter((a) => !a.isRead);

  const unconfirmedCount =
    (!profile.personalConfirmed && Boolean(profile.fullName || profile.email)
      ? 1
      : 0) +
    profile.skills.filter((s) => !s.confirmed).length +
    profile.education.filter((e) => !e.confirmed).length +
    profile.experience.filter((e) => !e.confirmed).length +
    profile.projects.filter((p) => !p.confirmed).length;

  const hasResume = Boolean(profile.activeResume);
  const isReviewed =
    hasResume && unconfirmedCount === 0 && profile.personalConfirmed;

  const profileNeedsConfirmation =
    profileLoaded &&
    (!profile.experienceConfirmed ||
      profile.skills.filter((s) => s.confirmed).length === 0);

  const recentEvents = useMemo(() => {
    const items: Array<{
      id: string;
      date: string;
      label: string;
      company: string;
      role: string;
    }> = [];
    for (const app of trackedApplications) {
      for (const ev of app.history) {
        items.push({
          id: ev.id,
          date: ev.date,
          label: ev.label,
          company: app.company,
          role: app.title,
        });
      }
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  }, [trackedApplications]);

  const pipelineCounts = {
    Preparing: trackedApplications.filter(
      (a) => a.status === "Preparing" || a.status === "ReadyToSubmit"
    ).length,
    Submitted: trackedApplications.filter((a) => a.status === "Submitted")
      .length,
    Interview: trackedApplications.filter((a) => a.status === "Interview")
      .length,
    Offer: trackedApplications.filter((a) => a.status === "Offer").length,
  };

  return (
    <div className="space-y-8">
      <PageHeader
        meta={
          <>
            {profileLoaded && (
              <Badge
                tone={!hasResume ? "muted" : isReviewed ? "success" : "warning"}
                mono
              >
                {!hasResume
                  ? "Resume not uploaded"
                  : isReviewed
                    ? "Resume uploaded · Reviewed"
                    : `Resume uploaded · ${unconfirmedCount} to review`}
              </Badge>
            )}
            <span className="text-xs text-[var(--fg-secondary)]">
              {KOKOMI_BRAND.tagline}
            </span>
          </>
        }
        title={firstName ? `Good day, ${firstName}.` : "Welcome to kokomi."}
        subtitle="Verified, profile-matched job discovery & application preparation for India and India-eligible remote roles."
        actions={
          <>
            {profileLoaded && (!hasResume || profileNeedsConfirmation) ? (
              <Link
                href="/resume"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                <FileCheck2 className="h-3.5 w-3.5 text-[var(--status-warning-fg)]" />
                {!hasResume
                  ? "Upload PDF resume"
                  : "Confirm Resume & Profile"}
              </Link>
            ) : unconfirmedCount > 0 ? (
              <Link
                href="/resume"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                <FileCheck2 className="h-3.5 w-3.5 text-[var(--status-warning-fg)]" />
                Review {unconfirmedCount} extracted items
              </Link>
            ) : null}
            <Link
              href="/discover"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-90"
            >
              <Compass className="h-3.5 w-3.5" />
              Discover jobs
            </Link>
          </>
        }
      />

      {/* Discovery & Activity Summary Strip */}
      <section aria-label="Workspace summary">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <Card className="p-4">
            <p className="text-xs font-medium text-[var(--fg-secondary)]">
              Qualified matches
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-[var(--fg-primary)]">
                {opportunities.length}
              </span>
              <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                of {exclusionSummary?.totalDiscovered ?? 0} checked
              </span>
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-medium text-[var(--fg-secondary)]">
              Tracked applications
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-[var(--fg-primary)]">
                {activeApps.length}
              </span>
              <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                {pipelineCounts.Submitted} submitted
              </span>
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-medium text-[var(--fg-secondary)]">
              Follow-ups due
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-[var(--fg-primary)]">
                {pendingFollowUps.length}
              </span>
              <span className="font-mono text-[11px] text-[var(--status-warning-fg)]">
                Action needed
              </span>
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-medium text-[var(--fg-secondary)]">
              Drafts for approval
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-[var(--fg-primary)]">
                {pendingDrafts.length}
              </span>
              <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                Review first
              </span>
            </div>
          </Card>
        </div>
      </section>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Qualified Top Matches */}
        <section className="min-w-0 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                Verified qualifying opportunities
              </h2>
              <p className="text-xs text-[var(--fg-secondary)]">
                Only open, verified opportunities compatible with your confirmed
                profile and preferred Indian cities or India-eligible remote work.
              </p>
            </div>
            <Link
              href="/discover"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-primary)] hover:underline"
            >
              View all ({opportunities.length})
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!discoveryLoaded ? (
            <Card className="p-6 text-xs text-[var(--fg-secondary)]">
              Checking verified opportunities...
            </Card>
          ) : rankedOpportunities.length === 0 ? (
            <Card className="p-6">
              <p className="text-sm font-medium text-[var(--fg-primary)]">
                {profileNeedsConfirmation
                  ? "Confirm your profile & preferred Indian locations first"
                  : (exclusionSummary?.totalDiscovered ?? 0) > 0
                    ? `0 of ${exclusionSummary?.totalDiscovered} scanned jobs passed all strict India & profile checks`
                    : "No verified opportunities synced yet"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
                {profileNeedsConfirmation
                  ? "KOKOMI hides generic, foreign, and unverified listings. Confirm your skills, experience, and Indian cities in Resume & Profile to see matching verified opportunities."
                  : "KOKOMI enforces strict verification, India location eligibility, and skill alignment — never filling your dashboard with irrelevant or suspicious jobs."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {profileNeedsConfirmation ? (
                  <Link
                    href="/resume"
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)]"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Go to Resume &amp; Profile
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={syncingDiscovery}
                    onClick={() => void runDiscoverySync()}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${syncingDiscovery ? "animate-spin" : ""}`}
                    />
                    {syncingDiscovery ? "Syncing sources..." : "Sync live sources"}
                  </button>
                )}
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)]"
                >
                  Inspect filter audit
                </Link>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {rankedOpportunities.slice(0, 3).map((opp) => (
                <OpportunityCard key={opp.id} opportunity={opp} compact />
              ))}
            </div>
          )}
        </section>

        {/* Right Activity & Reminders Column */}
        <aside className="min-w-0 space-y-6">
          {unreadAlerts.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[var(--fg-secondary)]" />
                  <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
                    Discovery alerts ({unreadAlerts.length})
                  </h2>
                </div>
                <Link
                  href="/discover?tab=sources"
                  className="text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                >
                  Inspect
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {unreadAlerts.slice(0, 3).map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs"
                  >
                    <p className="font-medium text-[var(--fg-primary)]">
                      {alert.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">
                      {alert.message}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Follow-up Reminders */}
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
                  Follow-up reminders
                </h2>
              </div>
              <Link
                href="/applications"
                className="text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              >
                Pipeline
              </Link>
            </div>

            <div className="mt-4 space-y-2.5">
              {pendingFollowUps.length === 0 ? (
                <p className="py-3 text-xs text-[var(--fg-secondary)]">
                  No pending follow-ups right now.
                </p>
              ) : (
                pendingFollowUps.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <Link
                        href={
                          app.discoveredJobId
                            ? `/discover/opportunities/${app.discoveredJobId}`
                            : "/applications"
                        }
                        className="block truncate text-xs font-medium text-[var(--fg-primary)] hover:underline"
                      >
                        {app.company} · {app.title}
                      </Link>
                      <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--status-warning-fg)]">
                        <Clock className="h-3 w-3" />
                        Due {app.followUpDate?.slice(0, 10)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void updateTrackedApplication(app.id, {
                          followUpDone: true,
                        })
                      }
                      aria-label={`Mark follow-up for ${app.company} complete`}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--status-success-fg)]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Recent Outreach */}
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
                  Outreach drafts
                </h2>
              </div>
              <Link
                href="/outreach"
                className="text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              >
                Open inbox
              </Link>
            </div>

            <div className="mt-4 space-y-2.5">
              {outreach.slice(0, 3).map((item) => (
                <Link
                  key={item.id}
                  href={`/outreach?draft=${item.id}`}
                  className="block rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--fg-primary)]">
                      {item.subject}
                    </span>
                    <Badge
                      className="shrink-0 whitespace-nowrap"
                      tone={
                        item.status === "sent_preview" ? "success" : "warning"
                      }
                    >
                      {item.status === "sent_preview"
                        ? "Approved"
                        : "Needs Approval"}
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-[10.5px] text-[var(--fg-secondary)]">
                    Updated {item.updatedAt}
                  </p>
                </Link>
              ))}
            </div>
          </Card>

          {/* Application Activity */}
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
                  Application pipeline
                </h2>
              </div>
              <Link
                href="/applications"
                className="text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              >
                All ({trackedApplications.length})
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {(
                ["Preparing", "Submitted", "Interview", "Offer"] as const
              ).map((stage) => (
                <div
                  key={stage}
                  className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2 py-2"
                >
                  <div className="font-mono text-sm font-semibold tabular-nums text-[var(--fg-primary)]">
                    {pipelineCounts[stage]}
                  </div>
                  <div className="text-[10.5px] text-[var(--fg-secondary)]">
                    {stage}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2.5 border-t border-[var(--border-primary)] pt-3.5">
              {recentEvents.length === 0 ? (
                <p className="text-xs text-[var(--fg-secondary)]">
                  Track any qualifying role to log preparation and submission milestones.
                </p>
              ) : (
                recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--fg-primary)]">
                        {ev.label}
                      </p>
                      <p className="truncate text-[11px] text-[var(--fg-secondary)]">
                        {ev.company} · {ev.role}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--fg-secondary)]">
                      {ev.date.slice(0, 10)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
