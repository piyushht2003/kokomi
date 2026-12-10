"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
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
import type {
  ApplicationPrepPack,
  DiscoveredOpportunity,
  TrackedApplicationItem,
} from "@/types/kokomi";

interface VerificationLogEntry {
  id: string;
  status: string;
  reason: string;
  checkedAt: string;
}

function statusTone(status: string): BadgeTone {
  if (status === "VERIFIED") return "success";
  if (status === "SUSPICIOUS" || status === "CLOSED_OR_EXPIRED") return "danger";
  return "warning";
}

function OpportunityDetailBody() {
  const params = useParams<{ id: string }>();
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
  const [trackedApp, setTrackedApp] = useState<TrackedApplicationItem | null>(
    null
  );
  const [logs, setLogs] = useState<VerificationLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [reverifying, setReverifying] = useState(false);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deadlineInput, setDeadlineInput] = useState("");
  const [followUpInput, setFollowUpInput] = useState("");
  const [notesInput, setNotesInput] = useState("");

  const applyPayload = useCallback(
    (data: {
      opportunity: DiscoveredOpportunity;
      prepPack?: ApplicationPrepPack | null;
      trackedApplication?: TrackedApplicationItem | null;
      verificationLogs?: VerificationLogEntry[];
    }) => {
      setOpportunity(data.opportunity);
      setPrepPack(data.prepPack ?? null);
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

  const handleReverify = async () => {
    setReverifying(true);
    try {
      const res = await fetch(`/api/discovery/jobs/${params.id}?reverify=1`, {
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

  useEffect(() => {
    let active = true;
    fetch(`/api/discovery/jobs/${params.id}`, { cache: "no-store" })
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
  }, [applyPayload, params.id, profile]);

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
      <div className="space-y-6">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !opportunity) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Opportunity not found"
        description={error || "This discovered opportunity may have been removed."}
        actionLabel="Back to Discover Jobs"
        actionHref="/discover"
      />
    );
  }

  const hasConfirmedSkills = profile.skills.some((s) => s.confirmed);
  const trust = opportunity.companyTrust;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Discover Jobs
        </Link>
        {trackedApp && (
          <Link
            href="/applications"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-primary)] hover:underline"
          >
            View in Applications Tracker ({trackedApp.status})
          </Link>
        )}
      </div>

      {/* Header */}
      <Card className="p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-[-0.02em] text-[var(--fg-primary)] sm:text-2xl">
                {opportunity.title}
              </h1>
              <MatchPill
                score={opportunity.relevanceScore}
                hasProfileSkills={hasConfirmedSkills}
              />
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
                tone={
                  opportunity.qualificationPassed ? "success" : "warning"
                }
              >
                {opportunity.qualificationPassed
                  ? "Passes Strict Feed Gate"
                  : "Excluded from Strict Feed"}
              </Badge>
            </div>

            <p className="text-sm text-[var(--fg-secondary)]">
              <span className="font-medium text-[var(--fg-primary)]">
                {opportunity.company}
              </span>{" "}
              · {opportunity.location} ({opportunity.workArrangement})
              {opportunity.employmentType ? ` · ${opportunity.employmentType}` : ""}
            </p>

            <p className="text-xs text-[var(--fg-secondary)]">
              {opportunity.indiaEligibilityReason}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px] text-[var(--fg-secondary)]">
              <span>Platform: {opportunity.originalPlatform}</span>
              <span>·</span>
              <span>Discovered {opportunity.discoveredAt.slice(0, 10)}</span>
              {opportunity.lastReverifiedAt && (
                <>
                  <span>·</span>
                  <span>
                    Re-checked {opportunity.lastReverifiedAt.slice(0, 10)}
                    {opportunity.destinationHttpStatus
                      ? ` (HTTP ${opportunity.destinationHttpStatus})`
                      : ""}
                  </span>
                </>
              )}
              {opportunity.salary && (
                <>
                  <span>·</span>
                  <span className="text-[var(--fg-primary)]">
                    {opportunity.salary}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleReverify()}
              disabled={reverifying}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${reverifying ? "animate-spin" : ""}`}
              />
              {reverifying ? "Re-verifying..." : "Re-verify URL"}
            </button>

            <button
              type="button"
              onClick={() => void handleToggleSave()}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${
                opportunity.isSaved
                  ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-primary)]"
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={opportunity.isSaved ? "currentColor" : "none"}
              />
              {opportunity.isSaved ? "Saved" : "Save"}
            </button>

            {opportunity.officialApplicationUrl && (
              <a
                href={opportunity.officialApplicationUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90"
              >
                Open Official Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </Card>

      {!opportunity.qualificationPassed &&
        opportunity.exclusionReasons.length > 0 && (
          <Card className="border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-xs">
            <p className="font-semibold text-[var(--status-warning-fg)]">
              Why this listing does not appear in your Qualified Feed:
            </p>
            <ul className="mt-1 list-disc pl-4 text-[var(--fg-secondary)]">
              {opportunity.exclusionReasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </Card>
        )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-6">
          {/* Why You Qualify & Eligibility */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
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
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            )}

            <ul className="mt-2 space-y-1.5 text-xs text-[var(--fg-secondary)]">
              {opportunity.eligibility.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--fg-secondary)]" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[var(--fg-secondary)]">Batches: </span>
                <span className="font-mono text-[var(--fg-primary)]">
                  {opportunity.eligibleBatches.join(", ") || "Not stated"}
                </span>
              </div>
              <div>
                <span className="text-[var(--fg-secondary)]">Experience: </span>
                <span className="font-mono text-[var(--fg-primary)]">
                  {opportunity.experienceRequirements || "Not stated"}
                </span>
              </div>
              <div>
                <span className="text-[var(--fg-secondary)]">Degree: </span>
                <span className="text-[var(--fg-primary)]">
                  {opportunity.educationRequirements || "Not stated"}
                </span>
              </div>
              <div>
                <span className="text-[var(--fg-secondary)]">Deadline: </span>
                <span className="font-mono text-[var(--fg-primary)]">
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

          {/* Application Form Prep Pack */}
          {prepPack && (
            <Card className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-[var(--fg-secondary)]" />
                  <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                    Application form preparation pack
                  </h2>
                </div>
                <Badge tone="neutral" mono>
                  Confirmed profile only
                </Badge>
              </div>

              <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                Copy your confirmed profile details into{" "}
                <span className="font-medium text-[var(--fg-primary)]">
                  {opportunity.company}
                </span>
                &apos;s official application portal. KOKOMI never submits a form
                without your explicit confirmation.
              </p>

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
                    <div className="min-w-0">
                      <span className="block font-medium text-[var(--fg-secondary)]">
                        {field.label}
                      </span>
                      <span className="block truncate font-mono text-[var(--fg-primary)]">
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

          {/* Personalized Email Outreach & Interview Prep */}
          {prepPack && (
            <Card className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[var(--fg-secondary)]" />
                  <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                    Tailored application email draft
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleOpenOutreachDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90"
                >
                  Open in Email Outreach
                </button>
              </div>
              <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4 text-xs">
                <p className="font-mono font-semibold text-[var(--fg-primary)]">
                  Subject: {prepPack.tailoredEmailSubject}
                </p>
                <pre className="mt-3 whitespace-pre-wrap font-sans leading-relaxed text-[var(--fg-secondary)]">
                  {prepPack.tailoredEmailBody}
                </pre>
              </div>
              <p className="text-[11px] text-[var(--fg-secondary)]">
                Review and explicitly approve in Email Outreach before sending.
              </p>
            </Card>
          )}

          {/* Description */}
          <Card className="p-6">
            <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
              Role description
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[var(--fg-secondary)]">
              {opportunity.description || "No extended description available."}
            </p>
          </Card>
        </div>

        {/* Right Assistance & Verification Rail */}
        <aside className="space-y-6">
          {/* Persistent Application Submission & Deadline Tracker */}
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between">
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

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={trackingBusy}
                onClick={() => void handleStartTracking(false)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
              >
                {trackedApp ? "Save Tracker Notes" : "Save to Application Tracker"}
              </button>

              {!trackedApp?.submissionConfirmed ? (
                <button
                  type="button"
                  disabled={trackingBusy}
                  onClick={() => void handleStartTracking(true)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3 py-2 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm I Submitted Application
                </button>
              ) : (
                <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs text-[var(--status-success-fg)]">
                  Submission confirmed by you on{" "}
                  {trackedApp.submittedAt?.slice(0, 10)}.
                </div>
              )}
            </div>
          </Card>

          {/* Company Trust (Separate from Vacancy Verification) */}
          <Card className="space-y-3 p-6">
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
                    <span className="font-mono">{trust.officialDomain}</span>
                  </p>
                )}
                <p className="leading-relaxed">{trust.identityNotes}</p>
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

          {/* Honest Recruiter Contact Status */}
          {prepPack && (
            <Card className="space-y-2.5 p-6">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                  Recruiter contact status
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                {prepPack.recruiterStatusNote}
              </p>
            </Card>
          )}

          {/* Interview Prep Checklist */}
          {prepPack && prepPack.interviewPrepChecklist.length > 0 && (
            <Card className="space-y-3 p-6">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--fg-secondary)]" />
                <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                  Interview preparation focus
                </h2>
              </div>
              <ul className="space-y-2.5 text-xs">
                {prepPack.interviewPrepChecklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5"
                  >
                    <p className="font-medium text-[var(--fg-primary)]">
                      {item.topic}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">
                      {item.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Vacancy Verification & Destination Re-check History */}
          <Card className="space-y-3 p-6">
            <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
              Vacancy verification &amp; logs
            </h2>
            <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
              {opportunity.verificationNotes}
            </p>
            {prepPack && (
              <p className="text-[11px] text-[var(--fg-secondary)]">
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
                    <p className="mt-1 text-[11px] text-[var(--fg-secondary)]">
                      {l.reason}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function OpportunityDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <OpportunityDetailBody />
    </Suspense>
  );
}
