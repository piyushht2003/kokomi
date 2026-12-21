"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useKokomi } from "@/context/kokomi-context";
import type { EmailTone } from "@/types/kokomi";

function OutreachWorkspace() {
  const searchParams = useSearchParams();
  const requestedDraftId = searchParams.get("draft");

  const {
    outreach,
    jobs,
    discoveryData,
    recruiters,
    settings,
    updateDraft,
    regenerateDraft,
    approveAndSendPreview,
    updateSettings,
    notify,
  } = useKokomi();

  const [userTab, setUserTab] = useState<"drafts" | "sent" | null>(null);
  const [userSelectedId, setUserSelectedId] = useState<string | null>(null);

  const requestedMatch = requestedDraftId
    ? outreach.find((d) => d.id === requestedDraftId)
    : undefined;

  const activeTab: "drafts" | "sent" =
    userTab ?? (requestedMatch?.status === "sent_preview" ? "sent" : "drafts");
  const selectedId = userSelectedId ?? requestedDraftId;

  const drafts = useMemo(
    () => outreach.filter((d) => d.status === "draft"),
    [outreach]
  );
  const sentHistory = useMemo(
    () => outreach.filter((d) => d.status === "sent_preview"),
    [outreach]
  );

  const allDiscovered = useMemo(
    () => [
      ...(discoveryData?.opportunities ?? []),
      ...(discoveryData?.excludedOpportunities ?? []),
    ],
    [discoveryData]
  );

  const visibleList = activeTab === "drafts" ? drafts : sentHistory;
  const currentDraft =
    visibleList.find((d) => d.id === selectedId) ?? visibleList[0];
  const currentJob = currentDraft
    ? jobs.find((j) => j.id === currentDraft.jobId)
    : undefined;
  const currentDiscovered = currentDraft
    ? allDiscovered.find((d) => d.id === currentDraft.jobId)
    : undefined;
  const currentRecruiter = currentDraft
    ? recruiters.find((r) => r.id === currentDraft.recruiterId)
    : undefined;

  const copyDraft = async () => {
    if (!currentDraft) return;
    const text = `Subject: ${currentDraft.subject}\n\n${currentDraft.body}`;
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied email subject and body", "success");
    } catch {
      notify("Clipboard unavailable in this browser context", "warning");
    }
  };

  const mailtoHref =
    currentDraft && currentRecruiter
      ? `mailto:${encodeURIComponent(currentRecruiter.email)}?subject=${encodeURIComponent(
          currentDraft.subject
        )}&body=${encodeURIComponent(currentDraft.body)}`
      : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        meta={
          <Badge tone={settings.gmailConnectedPreview ? "success" : "warning"}>
            {settings.gmailConnectedPreview
              ? `Gmail preview · ${settings.gmailAddress}`
              : "Gmail not connected · Preview mode"}
          </Badge>
        }
        title="Email Outreach"
        subtitle="Review, edit, and explicitly approve personalized outreach emails before anything is sent."
        actions={
          <button
            type="button"
            onClick={() =>
              updateSettings({
                gmailConnectedPreview: !settings.gmailConnectedPreview,
              })
            }
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <Mail className="h-3.5 w-3.5" />
            {settings.gmailConnectedPreview
              ? "Disconnect preview Gmail"
              : "Enable Gmail preview status"}
          </button>
        }
      />

      {/* Honest Gmail Integration Notice */}
      <Card className="flex flex-col gap-3 border-[var(--border-primary)] bg-[var(--bg-muted)]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-primary)]" />
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-[var(--fg-primary)]">
              Human-in-the-loop outreach safeguard
            </p>
            <p className="text-[var(--fg-secondary)]">
              Drafts never auto-send. In this local preview, approving records
              the email in Sent History without transmitting via live Gmail
              OAuth — or use &ldquo;Open in Mail app&rdquo; to send directly.
            </p>
          </div>
        </div>
        <Link
          href="/settings"
          className="shrink-0 text-xs font-medium text-[var(--fg-primary)] underline"
        >
          Integration settings
        </Link>
      </Card>

      {/* Tabs */}
      <div className="inline-flex items-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-0.5">
        <button
          type="button"
          onClick={() => {
            setUserTab("drafts");
            setUserSelectedId(null);
          }}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "drafts"
              ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
              : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          }`}
        >
          <span>Drafts awaiting approval</span>
          <span className="font-mono text-[11px] tabular-nums opacity-75">
            {drafts.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setUserTab("sent");
            setUserSelectedId(null);
          }}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "sent"
              ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
              : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          }`}
        >
          <span>Sent history</span>
          <span className="font-mono text-[11px] tabular-nums opacity-75">
            {sentHistory.length}
          </span>
        </button>
      </div>

      {visibleList.length === 0 ? (
        <EmptyState
          icon={Mail}
          title={
            activeTab === "drafts"
              ? "No outreach drafts awaiting approval"
              : "No outreach recorded yet"
          }
          description={
            activeTab === "drafts"
              ? "Open any role in Discover Jobs or Recruiter Contacts to generate a tailored email draft."
              : "Approved outreach messages will appear here with timestamps and recipient details."
          }
          actionLabel="Explore roles"
          actionHref="/discover"
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Draft List */}
          <div className="min-w-0 space-y-2.5">
            {visibleList.map((item) => {
              const job = jobs.find((j) => j.id === item.jobId);
              const disc = allDiscovered.find((d) => d.id === item.jobId);
              const rec = recruiters.find((r) => r.id === item.recruiterId);
              const isSelected = currentDraft?.id === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setUserSelectedId(item.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? "border-[var(--fg-primary)] bg-[var(--bg-secondary)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-secondary)]/70 hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[var(--fg-primary)]">
                      {rec?.name ?? (disc ? `${disc.company} Hiring Team` : "Hiring Contact")}
                    </span>
                    <Badge
                      tone={
                        item.status === "sent_preview" ? "success" : "warning"
                      }
                    >
                      {item.status === "sent_preview" ? "Sent" : "Draft"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--fg-secondary)]">
                    {disc
                      ? `${disc.company} · ${disc.title}`
                      : job
                        ? `${job.company} · ${job.title}`
                        : item.subject}
                  </p>
                  <p className="mt-2 truncate text-xs font-medium text-[var(--fg-primary)]">
                    {item.subject}
                  </p>
                  <p className="mt-1 font-mono text-[10.5px] text-[var(--fg-secondary)]">
                    {item.sentAt
                      ? `Sent ${item.sentAt}`
                      : `Updated ${item.updatedAt}`}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Draft Editor / Sent Preview */}
          {currentDraft && (
            <Card className="space-y-5 p-6">
              <div className="flex flex-col gap-3 border-b border-[var(--border-primary)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[var(--fg-primary)]">
                    To: {currentRecruiter?.name ?? (currentDiscovered ? `${currentDiscovered.company} Hiring Team` : "Verified Recipient Pending")}{" "}
                    <span className="font-mono text-xs font-normal text-[var(--fg-secondary)]">
                      {currentRecruiter?.email
                        ? `<${currentRecruiter.email}>`
                        : "(No verified email retrieved — use official portal or enter verified address)"}
                    </span>
                  </p>
                  {currentDiscovered ? (
                    <Link
                      href={`/discover/opportunities/${currentDiscovered.id}`}
                      className="mt-0.5 inline-block text-xs text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:underline"
                    >
                      Role: {currentDiscovered.title} at {currentDiscovered.company}
                    </Link>
                  ) : (
                    currentJob && (
                      <Link
                        href={`/jobs/${currentJob.id}`}
                        className="mt-0.5 inline-block text-xs text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:underline"
                      >
                        Role: {currentJob.title} at {currentJob.company}
                      </Link>
                    )
                  )}
                </div>

                {currentDraft.status === "draft" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] text-[var(--fg-secondary)]">
                      Tone:
                    </span>
                    {(["concise", "warm", "technical"] as EmailTone[]).map(
                      (tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => regenerateDraft(currentDraft.id, tone)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                            currentDraft.tone === tone
                              ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                              : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                          }`}
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                          {tone}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5 text-xs">
                  <span className="font-medium text-[var(--fg-secondary)]">
                    Subject
                  </span>
                  <input
                    type="text"
                    value={currentDraft.subject}
                    readOnly={currentDraft.status === "sent_preview"}
                    onChange={(e) =>
                      updateDraft(currentDraft.id, {
                        subject: e.target.value,
                        approved: false,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-sm font-medium text-[var(--fg-primary)] focus:border-[var(--fg-primary)] focus:outline-none read-only:opacity-80"
                  />
                </label>

                <label className="block space-y-1.5 text-xs">
                  <span className="font-medium text-[var(--fg-secondary)]">
                    Message body
                  </span>
                  <textarea
                    rows={12}
                    value={currentDraft.body}
                    readOnly={currentDraft.status === "sent_preview"}
                    onChange={(e) =>
                      updateDraft(currentDraft.id, {
                        body: e.target.value,
                        approved: false,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3.5 text-sm leading-relaxed text-[var(--fg-primary)] focus:border-[var(--fg-primary)] focus:outline-none read-only:opacity-85"
                  />
                </label>
              </div>

              {currentDraft.status === "draft" ? (
                <div className="space-y-4 border-t border-[var(--border-primary)] pt-4">
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3.5 text-xs">
                    <input
                      type="checkbox"
                      checked={currentDraft.approved}
                      onChange={(e) =>
                        updateDraft(currentDraft.id, {
                          approved: e.target.checked,
                        })
                      }
                      className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span className="leading-relaxed text-[var(--fg-primary)]">
                      I have reviewed the recipient address, matched skills, and
                      message text and explicitly approve sending this outreach.
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={copyDraft}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy draft
                      </button>
                      {mailtoHref && (
                        <a
                          href={mailtoHref}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                        >
                          Open in Mail app
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!currentDraft.approved}
                      onClick={() => approveAndSendPreview(currentDraft.id)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {settings.gmailConnectedPreview
                        ? "Send via Gmail (Preview)"
                        : "Approve & Log Preview Send"}
                    </button>
                  </div>

                  {!currentDraft.approved && (
                    <p className="flex items-center gap-1.5 text-[11px] text-[var(--fg-secondary)]">
                      <AlertTriangle className="h-3.5 w-3.5 text-[var(--status-warning-fg)]" />
                      Explicit confirmation checkbox required before send is
                      enabled.
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-primary)] pt-4">
                  <div className="flex items-center gap-2 text-xs text-[var(--status-success-fg)]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      Approved & recorded in preview history at{" "}
                      <span className="font-mono">{currentDraft.sentAt}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={copyDraft}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy sent message
                  </button>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

export default function EmailOutreachPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <OutreachWorkspace />
    </Suspense>
  );
}
