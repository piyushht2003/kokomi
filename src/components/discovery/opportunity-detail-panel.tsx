"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MatchPill } from "@/components/ui/match-pill";
import { Skeleton } from "@/components/ui/skeleton";
import { useKokomi } from "@/context/kokomi-context";
import { formatCompactUrl } from "@/lib/url-display";
import type {
  ApplicationPrepPack,
  DiscoveredOpportunity,
  RecruiterLookupResult,
  TrackedApplicationItem,
} from "@/types/kokomi";

interface VerificationLogEntry {
  id: string;
  status: string;
  reason: string;
  checkedAt: string;
}

type DetailTab = "overview" | "recruiter" | "apply";

function statusTone(status: string): BadgeTone {
  if (status === "VERIFIED") return "success";
  if (status === "SUSPICIOUS" || status === "CLOSED_OR_EXPIRED") return "danger";
  return "warning";
}

interface OpportunityDetailPanelProps {
  opportunityId: string | null;
  embedded?: boolean;
  onBack?: () => void;
}

export function OpportunityDetailPanel({
  opportunityId,
  embedded = false,
  onBack,
}: OpportunityDetailPanelProps) {
  if (!opportunityId) {
    return (
      <EmptyState
        icon={Compass}
        title="Select a job to inspect details"
        description="Choose any verified role from the list on the left to inspect match reasoning, recruiter contacts, company trust, and application prep."
      />
    );
  }

  return (
    <OpportunityDetailPanelBody
      key={opportunityId}
      opportunityId={opportunityId}
      embedded={embedded}
      onBack={onBack}
    />
  );
}

function OpportunityDetailPanelBody({
  opportunityId,
  embedded = false,
  onBack,
}: {
  opportunityId: string;
  embedded?: boolean;
  onBack?: () => void;
}) {
  const router = useRouter();
  const {
    toggleSaveDiscoveredJob,
    profile,
    notify,
    createTrackedApplication,
    updateTrackedApplication,
    createDraftFromDiscoveredJob,
  } = useKokomi();

  const [opportunity, setOpportunity] = useState<DiscoveredOpportunity | null>(
    null
  );
  const [prepPack, setPrepPack] = useState<ApplicationPrepPack | null>(null);
  const [recruiterLookup, setRecruiterLookup] =
    useState<RecruiterLookupResult | null>(null);
  const [trackedApp, setTrackedApp] = useState<TrackedApplicationItem | null>(
    null
  );
  const [logs, setLogs] = useState<VerificationLogEntry[]>([]);
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [loading, setLoading] = useState(true);
  const [reverifying, setReverifying] = useState(false);
  const [lookingUpRecruiter, setLookingUpRecruiter] = useState(false);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deadlineInput, setDeadlineInput] = useState("");
  const [followUpInput, setFollowUpInput] = useState("");
  const [notesInput, setNotesInput] = useState("");

  const applyPayload = useCallback(
    (data: {
      opportunity: DiscoveredOpportunity;
      prepPack?: ApplicationPrepPack | null;
      recruiterLookup?: RecruiterLookupResult | null;
      trackedApplication?: TrackedApplicationItem | null;
      verificationLogs?: VerificationLogEntry[];
    }) => {
      setOpportunity(data.opportunity);
      setPrepPack(data.prepPack ?? null);
      if (data.recruiterLookup !== undefined) {
        setRecruiterLookup(data.recruiterLookup);
      }
      const app = data.trackedApplication ?? null;
      setTrackedApp(app);
      setDeadlineInput(
        app?.deadline
          ? app.deadline.slice(0, 10)
          : data.opportunity?.expiresAt
            ? data.opportunity.expiresAt.slice(0, 10)
            : ""
      );
      setFollowUpInput(app?.followUpDate ? app.followUpDate.slice(0, 10) : "");
      setNotesInput(app?.notes || "");
      setLogs(data.verificationLogs ?? []);
    },
    []
  );

  useEffect(() => {
    let active = true;

    fetch(`/api/discovery/jobs/${opportunityId}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Opportunity not found");
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        applyPayload(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load details");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyPayload, opportunityId, profile]);

  const handleReverify = async () => {
    if (!opportunityId) return;
    setReverifying(true);
    try {
      const res = await fetch(`/api/discovery/jobs/${opportunityId}?reverify=1`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Opportunity not found");
      }
      applyPayload(data);
      notify("Live destination verification completed", "success");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Re-verification failed",
        "danger"
      );
    } finally {
      setReverifying(false);
    }
  };

  const handleLookupRecruiter = async () => {
    if (!opportunityId) return;
    setLookingUpRecruiter(true);
    try {
      const res = await fetch(`/api/discovery/jobs/${opportunityId}?recruiter=1`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Recruiter lookup failed");
      }
      applyPayload(data);
      const count = data.recruiterLookup?.findings?.length ?? 0;
      notify(
        count > 0
          ? `Found ${count} public recruiting contact(s)`
          : "Checked public sources — no verified email disclosed",
        count > 0 ? "success" : "neutral"
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Recruiter lookup failed",
        "danger"
      );
    } finally {
      setLookingUpRecruiter(false);
    }
  };

  const handleToggleSave = async () => {
    if (!opportunity) return;
    await toggleSaveDiscoveredJob(opportunity.id);
    setOpportunity((prev) =>
      prev ? { ...prev, isSaved: !prev.isSaved } : null
    );
  };

  const handleCopyValue = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify(`Copied ${label}`, "success");
    } catch {
      notify("Clipboard unavailable in browser context", "warning");
    }
  };

  const handleStartTracking = async (confirmSubmission = false) => {
    if (!opportunity) return;
    setTrackingBusy(true);
    try {
      if (!trackedApp) {
        const created = await createTrackedApplication({
          discoveredJobId: opportunity.id,
          status: confirmSubmission ? "Submitted" : "Preparing",
          confirmSubmission,
          deadline: deadlineInput || null,
          followUpDate: followUpInput || null,
          notes: notesInput,
        });
        if (created) setTrackedApp(created);
      } else {
        const updated = await updateTrackedApplication(trackedApp.id, {
          status: confirmSubmission ? "Submitted" : trackedApp.status,
          confirmSubmission: confirmSubmission ? true : undefined,
          deadline: deadlineInput || null,
          followUpDate: followUpInput || null,
          notes: notesInput,
        });
        if (updated) setTrackedApp(updated);
      }
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleOpenOutreachDraft = () => {
    if (!opportunity || !prepPack) return;
    const draftId = createDraftFromDiscoveredJob(opportunity, prepPack);
    router.push(`/outreach?draft=${draftId}`);
  };

  if (loading) {
    return (
      <div className="min-w-0 space-y-4">
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !opportunity) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Opportunity not found"
        description={error || "This discovered opportunity may have been removed."}
        actionLabel={onBack ? "Back to job list" : "Back to Discover Jobs"}
        actionHref={onBack ? undefined : "/discover"}
        onAction={onBack}
      />
    );
  }

  const hasConfirmedSkills = profile.skills.some((s) => s.confirmed);
  const trust = opportunity.companyTrust;

  return (
    <div className="min-w-0 space-y-4">
      {/* Top Context Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to job list
          </button>
        ) : !embedded ? (
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Discover Jobs
          </Link>
        ) : (
          <Link
            href={`/discover/opportunities/${opportunity.id}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          >
            Open standalone view
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}

        {trackedApp && (
          <Link
            href="/applications"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-soft-fg)] hover:underline"
          >
            Tracker: {trackedApp.status}
          </Link>
        )}
      </div>

      {/* Role Summary Header Card */}
      <Card className="p-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words [overflow-wrap:anywhere] text-lg font-semibold tracking-[-0.02em] text-[var(--fg-primary)] sm:text-xl">
                  {opportunity.title}
                </h1>
                <MatchPill
                  score={opportunity.relevanceScore}
                  hasProfileSkills={hasConfirmedSkills}
                />
              </div>

              <p className="text-xs text-[var(--fg-secondary)] sm:text-sm">
                <span className="font-medium text-[var(--fg-primary)]">
                  {opportunity.company}
                </span>{" "}
                · {opportunity.location} ({opportunity.workArrangement})
                {opportunity.employmentType ? ` · ${opportunity.employmentType}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={statusTone(opportunity.verificationStatus)}>
              {opportunity.verificationStatus === "VERIFIED" ? (
                <ShieldCheck className="h-3 w-3" />
              ) : opportunity.verificationStatus === "SUSPICIOUS" ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <ShieldAlert className="h-3 w-3" />
              )}
              Vacancy: {opportunity.verificationStatus}
            </Badge>
            <Badge
              tone={opportunity.qualificationPassed ? "success" : "warning"}
            >
              {opportunity.qualificationPassed
                ? "Qualified India / Remote"
                : "Excluded from Strict Feed"}
            </Badge>
            {opportunity.salary && (
              <Badge tone="neutral" mono>
                {opportunity.salary}
              </Badge>
            )}
          </div>

          <p className="text-xs text-[var(--fg-secondary)]">
            {opportunity.indiaEligibilityReason}
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-[var(--fg-secondary)]">
            <span>Platform: {opportunity.originalPlatform}</span>
            <span>·</span>
            <span>Discovered {opportunity.discoveredAt.slice(0, 10)}</span>
            {opportunity.lastReverifiedAt && (
              <>
                <span>·</span>
                <span>
                  Checked {opportunity.lastReverifiedAt.slice(0, 10)}
                  {opportunity.destinationHttpStatus
                    ? ` (HTTP ${opportunity.destinationHttpStatus})`
                    : ""}
                </span>
              </>
            )}
            {opportunity.originalAnnouncementUrl && (
              <>
                <span>·</span>
                <a
                  href={opportunity.originalAnnouncementUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--fg-primary)] hover:underline"
                >
                  {formatCompactUrl(opportunity.originalAnnouncementUrl)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-primary)] pt-3">
            {opportunity.officialApplicationUrl && (
              <a
                href={opportunity.officialApplicationUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] shadow-sm transition-colors hover:bg-[var(--accent-hover)]"
              >
                Open Official Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            <button
              type="button"
              onClick={() => void handleToggleSave()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                opportunity.isSaved
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={opportunity.isSaved ? "currentColor" : "none"}
              />
              {opportunity.isSaved ? "Saved" : "Save"}
            </button>

            <button
              type="button"
              onClick={() => void handleReverify()}
              disabled={reverifying}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${reverifying ? "animate-spin" : ""}`}
              />
              {reverifying ? "Checking..." : "Re-verify URL"}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("apply")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Prepare &amp; Track
            </button>
          </div>
        </div>
      </Card>

      {!opportunity.qualificationPassed &&
        opportunity.exclusionReasons.length > 0 && (
          <Card className="border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-xs">
            <p className="font-semibold text-[var(--status-warning-fg)]">
              Why this listing is excluded from your Qualified Feed:
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--fg-secondary)]">
              {opportunity.exclusionReasons.map((reason, idx) => (
                <li key={idx} className="break-words [overflow-wrap:anywhere]">
                  {reason}
                </li>
              ))}
            </ul>
          </Card>
        )}

      {/* Detail Panel Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Job detail sections"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-1.5"
      >
        {(
          [
            { id: "overview", label: "Overview & Fit", icon: Sparkles },
            { id: "recruiter", label: "Recruiter & Trust", icon: UserCheck },
            { id: "apply", label: "Apply & Tracker", icon: ClipboardCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isCurrent = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isCurrent
                  ? "bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] ring-1 ring-[var(--border-rail)]"
                  : "text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & FIT */}
      {activeTab === "overview" && (
        <div className="min-w-0 space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
                Why this matches &amp; eligibility breakdown
              </h2>
              <Badge
                tone={
                  opportunity.eligibility.verdict === "Eligible"
                    ? "success"
                    : opportunity.eligibility.verdict === "Potentially eligible"
                      ? "warning"
                      : opportunity.eligibility.verdict === "Not eligible"
                        ? "danger"
                        : "muted"
                }
              >
                {opportunity.eligibility.verdict}
              </Badge>
            </div>

            {opportunity.relevanceReasons.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs text-[var(--fg-secondary)]">
                {opportunity.relevanceReasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-success-fg)]" />
                    <span className="break-words [overflow-wrap:anywhere]">{r}</span>
                  </li>
                ))}
              </ul>
            )}

            {opportunity.eligibility.reasons.length > 0 && (
              <ul className="mt-2 space-y-1.5 text-xs text-[var(--fg-secondary)]">
                {opportunity.eligibility.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--fg-secondary)]" />
                    <span className="break-words [overflow-wrap:anywhere]">{r}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3.5 text-xs sm:grid-cols-2">
              <div className="min-w-0">
                <span className="text-[var(--fg-secondary)]">Batches: </span>
                <span className="break-words [overflow-wrap:anywhere] font-mono text-[var(--fg-primary)]">
                  {opportunity.eligibleBatches.join(", ") || "Not stated"}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[var(--fg-secondary)]">Experience: </span>
                <span className="break-words [overflow-wrap:anywhere] font-mono text-[var(--fg-primary)]">
                  {opportunity.experienceRequirements || "Not stated"}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[var(--fg-secondary)]">Degree: </span>
                <span className="break-words [overflow-wrap:anywhere] text-[var(--fg-primary)]">
                  {opportunity.educationRequirements || "Not stated"}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[var(--fg-secondary)]">Deadline: </span>
                <span className="break-words [overflow-wrap:anywhere] font-mono text-[var(--fg-primary)]">
                  {opportunity.expiresAt
                    ? opportunity.expiresAt.slice(0, 10)
                    : opportunity.registrationWindow || "Not stated"}
                </span>
              </div>
            </div>

            {(opportunity.matchedSkills.length > 0 ||
              opportunity.missingSkills.length > 0) && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {opportunity.matchedSkills.map((s) => (
                  <Badge key={s} tone="success">
                    <Check className="h-3 w-3" />
                    {s}
                  </Badge>
                ))}
                {opportunity.missingSkills.map((s) => (
                  <Badge key={s} tone="warning">
                    Missing / Unconfirmed: {s}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
              Role description
            </h2>
            <p className="mt-3 whitespace-pre-line break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[var(--fg-secondary)] sm:text-sm">
              {opportunity.description || "No extended description available."}
            </p>
          </Card>
        </div>
      )}

      {/* TAB 2: RECRUITER & TRUST */}
      {activeTab === "recruiter" && (
        <div className="min-w-0 space-y-4">
          <Card className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                  Public recruiter &amp; hiring contacts
                </h2>
              </div>
              <button
                type="button"
                disabled={lookingUpRecruiter}
                onClick={() => void handleLookupRecruiter()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${lookingUpRecruiter ? "animate-spin" : ""}`}
                />
                {lookingUpRecruiter
                  ? "Checking public sources..."
                  : recruiterLookup
                    ? "Re-check contacts"
                    : "Find public recruiter contacts"}
              </button>
            </div>

            <p className="break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[var(--fg-secondary)]">
              {recruiterLookup
                ? recruiterLookup.summaryNote
                : prepPack?.recruiterStatusNote ||
                  "KOKOMI checks only publicly accessible employer pages and announcement metadata — contacts are never fabricated."}
            </p>

            {recruiterLookup && recruiterLookup.findings.length > 0 && (
              <div className="space-y-2 pt-1">
                {recruiterLookup.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[var(--fg-primary)]">
                          {f.name}
                        </span>
                        <span className="ml-2 text-[11px] text-[var(--fg-secondary)]">
                          {f.role}
                        </span>
                      </div>
                      <Badge
                        tone={f.confidence === "high" ? "success" : "warning"}
                        mono
                      >
                        {f.confidence === "high"
                          ? "Verified Domain Email"
                          : "Medium Confidence"}
                      </Badge>
                    </div>
                    {f.email && (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="min-w-0 flex-1 break-all font-mono text-[var(--fg-primary)]">
                          {f.email}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyValue("recruiter email", f.email)}
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2 py-0.5 text-[11px] font-medium hover:border-[var(--border-strong)]"
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </button>
                      </div>
                    )}
                    <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
                      {f.notes}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px]">
                      <a
                        href={f.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--fg-primary)] hover:underline"
                      >
                        Source: {formatCompactUrl(f.sourceUrl)}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                  Company trust (separate check)
                </h2>
              </div>
              {trust && (
                <Badge
                  tone={
                    trust.reputationStatus === "verified_domain"
                      ? "success"
                      : trust.reputationStatus === "caution"
                        ? "danger"
                        : "warning"
                  }
                >
                  {trust.reputationStatus === "verified_domain"
                    ? "Verified Domain"
                    : trust.reputationStatus === "caution"
                      ? "Caution"
                      : "Unverified"}
                </Badge>
              )}
            </div>
            {trust ? (
              <div className="space-y-2 text-xs text-[var(--fg-secondary)]">
                {trust.officialDomain && (
                  <p>
                    <span className="font-medium text-[var(--fg-primary)]">
                      Official domain:{" "}
                    </span>
                    <span className="break-all font-mono">{trust.officialDomain}</span>
                  </p>
                )}
                <p className="break-words [overflow-wrap:anywhere] leading-relaxed">
                  {trust.identityNotes}
                </p>
                <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-[11px]">
                  <span className="font-medium text-[var(--fg-primary)]">
                    Employee reviews:{" "}
                  </span>
                  {trust.reviewsStatus === "checked" &&
                  trust.reviewSources.length > 0
                    ? `${trust.reviewSources.length} verified source(s)`
                    : "Unavailable — missing reviews are never treated as positive."}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--fg-secondary)]">
                Company identity check pending.
              </p>
            )}
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
              Vacancy verification &amp; logs
            </h2>
            <p className="break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[var(--fg-secondary)]">
              {opportunity.verificationNotes}
            </p>
            {prepPack && (
              <p className="break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
                {prepPack.destinationStatusNote}
              </p>
            )}
            <ol className="space-y-2.5 border-t border-[var(--border-primary)] pt-3 text-xs">
              {logs.map((l) => (
                <li key={l.id} className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fg-secondary)]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={statusTone(l.status)} mono>
                        {l.status}
                      </Badge>
                      <span className="font-mono text-[10.5px] text-[var(--fg-secondary)]">
                        {l.checkedAt.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
                      {l.reason}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}

      {/* TAB 3: APPLY & TRACKER */}
      {activeTab === "apply" && (
        <div className="min-w-0 space-y-4">
          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                  Application assistance &amp; tracker
                </h2>
              </div>
              {trackedApp && (
                <Badge
                  tone={trackedApp.submissionConfirmed ? "success" : "warning"}
                >
                  {trackedApp.status}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-medium text-[var(--fg-secondary)]">
                  Application deadline
                </span>
                <input
                  type="date"
                  value={deadlineInput}
                  onChange={(e) => setDeadlineInput(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 font-mono text-xs text-[var(--fg-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-[var(--fg-secondary)]">
                  Follow-up reminder
                </span>
                <input
                  type="date"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 font-mono text-xs text-[var(--fg-primary)]"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--fg-secondary)]">
                Application notes
              </span>
              <textarea
                rows={2}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Track portal ID, referral details, or interview prep notes..."
                className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs text-[var(--fg-primary)]"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={trackingBusy}
                onClick={() => void handleStartTracking(false)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
              >
                {trackedApp ? "Save Tracker Notes" : "Save to Application Tracker"}
              </button>

              {!trackedApp?.submissionConfirmed ? (
                <button
                  type="button"
                  disabled={trackingBusy}
                  onClick={() => void handleStartTracking(true)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-2 text-xs font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm I Submitted Application
                </button>
              ) : (
                <div className="flex-1 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs text-[var(--status-success-fg)]">
                  Submission confirmed by you on{" "}
                  {trackedApp.submittedAt?.slice(0, 10)}.
                </div>
              )}
            </div>
          </Card>

          {prepPack && (
            <Card className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-[var(--fg-secondary)]" />
                  <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                    Application form preparation pack
                  </h2>
                </div>
                <Badge tone="neutral" mono>
                  Confirmed profile only
                </Badge>
              </div>

              {prepPack.profileReadinessGaps.length > 0 && (
                <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-fg)]">
                  <p className="font-semibold">Complete in Resume &amp; Profile:</p>
                  <ul className="mt-1 list-disc pl-4">
                    {prepPack.profileReadinessGaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2">
                {prepPack.formFields.map((field) => (
                  <div
                    key={field.label}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block font-medium text-[var(--fg-secondary)]">
                        {field.label}
                      </span>
                      <span className="mt-0.5 block break-words [overflow-wrap:anywhere] font-mono text-[var(--fg-primary)]">
                        {field.value}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyValue(field.label, field.value)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                    >
                      <Copy className="h-3 w-3" />
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {prepPack && (
            <Card className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[var(--fg-secondary)]" />
                  <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                    Tailored application email draft
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleOpenOutreachDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                >
                  Open in Email Outreach
                </button>
              </div>
              <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4 text-xs">
                <p className="break-words [overflow-wrap:anywhere] font-mono font-semibold text-[var(--fg-primary)]">
                  Subject: {prepPack.tailoredEmailSubject}
                </p>
                <pre className="mt-3 whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-sans leading-relaxed text-[var(--fg-secondary)]">
                  {prepPack.tailoredEmailBody}
                </pre>
              </div>
            </Card>
          )}

          {prepPack && prepPack.interviewPrepChecklist.length > 0 && (
            <Card className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                  Interview preparation focus
                </h2>
              </div>
              <ul className="space-y-2 text-xs">
                {prepPack.interviewPrepChecklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5"
                  >
                    <p className="break-words [overflow-wrap:anywhere] font-medium text-[var(--fg-primary)]">
                      {item.topic}
                    </p>
                    <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
                      {item.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
