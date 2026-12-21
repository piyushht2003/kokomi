"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Columns3,
  ExternalLink,
  Layers,
  List,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { FilterSelect } from "@/components/ui/filter-select";
import { EmptyState } from "@/components/ui/empty-state";
import { useKokomi } from "@/context/kokomi-context";
import type {
  TrackedApplicationItem,
  TrackedApplicationStatus,
} from "@/types/kokomi";

const STAGES: TrackedApplicationStatus[] = [
  "Preparing",
  "ReadyToSubmit",
  "Submitted",
  "Interview",
  "Offer",
  "Rejected",
];

function statusTone(status: TrackedApplicationStatus): BadgeTone {
  switch (status) {
    case "Offer":
    case "Submitted":
      return "success";
    case "Interview":
    case "ReadyToSubmit":
      return "warning";
    case "Rejected":
      return "danger";
    default:
      return "neutral";
  }
}

export default function ApplicationsPage() {
  const {
    trackedApplications,
    trackedApplicationsLoaded,
    updateTrackedApplication,
    deleteTrackedApplication,
  } = useKokomi();

  const [viewMode, setViewMode] = useState<"board" | "list">("list");
  const [filterStatus, setFilterStatus] = useState<
    "All" | TrackedApplicationStatus
  >("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filteredApps = useMemo(() => {
    if (filterStatus === "All") return trackedApplications;
    return trackedApplications.filter((a) => a.status === filterStatus);
  }, [trackedApplications, filterStatus]);

  const selectedApp: TrackedApplicationItem | undefined =
    trackedApplications.find((a) => a.id === selectedId) ?? filteredApps[0];

  const handleStageChange = async (
    app: TrackedApplicationItem,
    nextStatus: TrackedApplicationStatus
  ) => {
    const needsConfirm =
      ["Submitted", "Interview", "Offer", "Rejected"].includes(nextStatus) &&
      !app.submissionConfirmed;
    await updateTrackedApplication(app.id, {
      status: nextStatus,
      confirmSubmission: needsConfirm ? true : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta={
          <Badge tone="muted" mono>
            {trackedApplications.length} tracked in SQLite
          </Badge>
        }
        title="Applications"
        subtitle="Track preparation, verified deadlines, explicit submission confirmations, follow-up reminders, and interview progress."
        actions={
          <div className="inline-flex items-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                  : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "board"
                  ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                  : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Pipeline
            </button>
          </div>
        }
      />

      {/* Stage Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {(["All", ...STAGES] as const).map((stage) => {
          const count =
            stage === "All"
              ? trackedApplications.length
              : trackedApplications.filter((a) => a.status === stage).length;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setFilterStatus(stage)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                filterStatus === stage
                  ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <span>{stage}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-75">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {!trackedApplicationsLoaded ? (
        <Card className="p-6 text-xs text-[var(--fg-secondary)]">
          Loading tracked applications...
        </Card>
      ) : trackedApplications.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No tracked applications yet"
          description="Open any qualified role in Discover Jobs, prepare your profile form pack, and track your application here. KOKOMI never marks a role as Submitted unless you explicitly confirm it."
          actionLabel="Open Discover Jobs"
          actionHref="/discover"
        />
      ) : viewMode === "board" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {STAGES.map((stage) => {
            const stageApps = trackedApplications.filter(
              (a) => a.status === stage
            );
            return (
              <div
                key={stage}
                className="flex flex-col rounded-xl border border-[var(--border-primary)] bg-[var(--bg-muted)]/60 p-3.5"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[var(--fg-primary)]">
                    {stage}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--fg-secondary)]">
                    {stageApps.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {stageApps.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--border-primary)] px-3 py-6 text-center text-xs text-[var(--fg-secondary)]">
                      No roles in {stage}
                    </div>
                  ) : (
                    stageApps.map((app) => {
                      const isSelected = selectedApp?.id === app.id;
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => setSelectedId(app.id)}
                          className={`w-full rounded-lg border bg-[var(--bg-secondary)] p-3.5 text-left transition-colors ${
                            isSelected
                              ? "border-[var(--fg-primary)]"
                              : "border-[var(--border-primary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <p className="text-xs font-semibold text-[var(--fg-primary)]">
                            {app.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
                            {app.company}
                          </p>
                          <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-[var(--fg-secondary)]">
                            <span>
                              {app.submissionConfirmed && app.submittedAt
                                ? `Submitted ${app.submittedAt.slice(0, 10)}`
                                : "Not submitted yet"}
                            </span>
                            {app.followUpDate &&
                              !app.followUpDone &&
                              app.status !== "Rejected" && (
                                <span className="text-[var(--status-warning-fg)]">
                                  Follow-up {app.followUpDate.slice(0, 10)}
                                </span>
                              )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            {filteredApps.map((app) => {
              const isSelected = selectedApp?.id === app.id;
              return (
                <Card
                  key={app.id}
                  className={`p-4 transition-colors ${
                    isSelected
                      ? "border-[var(--fg-primary)]"
                      : "hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectedId(app.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--fg-primary)]">
                          {app.title}
                        </span>
                        <Badge tone={statusTone(app.status)}>{app.status}</Badge>
                        {app.submissionConfirmed ? (
                          <Badge tone="success" mono>
                            Submission confirmed
                          </Badge>
                        ) : (
                          <Badge tone="muted" mono>
                            In prep
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
                        {app.company}
                        {app.location ? ` · ${app.location}` : ""}
                      </p>
                    </button>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-left sm:text-right">
                        <p className="font-mono text-[11px] tabular-nums text-[var(--fg-secondary)]">
                          {app.submittedAt
                            ? `Submitted ${app.submittedAt.slice(0, 10)}`
                            : `Created ${app.createdAt.slice(0, 10)}`}
                        </p>
                        {app.followUpDate && (
                          <p
                            className={`font-mono text-[11px] tabular-nums ${
                              app.followUpDone || app.status === "Rejected"
                                ? "text-[var(--fg-secondary)]"
                                : "text-[var(--status-warning-fg)]"
                            }`}
                          >
                            {app.followUpDone
                              ? "Follow-up complete"
                              : `Follow-up ${app.followUpDate.slice(0, 10)}`}
                          </p>
                        )}
                      </div>
                      <FilterSelect
                        size="sm"
                        align="right"
                        value={app.status}
                        onChange={(val) =>
                          void handleStageChange(
                            app,
                            val as TrackedApplicationStatus
                          )
                        }
                        ariaLabel={`Change status for ${app.title}`}
                        options={STAGES.map((s) => ({ value: s, label: s }))}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Detail Inspector */}
          {selectedApp && (
            <Card className="h-fit space-y-5 p-6">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border-primary)] pb-4">
                <div>
                  {selectedApp.discoveredJobId ? (
                    <Link
                      href={`/discover/opportunities/${selectedApp.discoveredJobId}`}
                      className="text-base font-semibold tracking-tight text-[var(--fg-primary)] hover:underline"
                    >
                      {selectedApp.title}
                    </Link>
                  ) : (
                    <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                      {selectedApp.title}
                    </h2>
                  )}
                  <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
                    {selectedApp.company}
                    {selectedApp.location ? ` · ${selectedApp.location}` : ""}
                  </p>
                </div>
                <Badge tone={statusTone(selectedApp.status)}>
                  {selectedApp.status}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 text-xs">
                  <span className="block font-medium text-[var(--fg-secondary)]">
                    Pipeline stage
                  </span>
                  <FilterSelect
                    fullWidth
                    value={selectedApp.status}
                    onChange={(val) =>
                      void handleStageChange(
                        selectedApp,
                        val as TrackedApplicationStatus
                      )
                    }
                    ariaLabel="Change selected application stage"
                    options={STAGES.map((s) => ({ value: s, label: s }))}
                  />
                </div>

                <label className="block space-y-1.5 text-xs">
                  <span className="flex items-center gap-1 font-medium text-[var(--fg-secondary)]">
                    <Calendar className="h-3.5 w-3.5" />
                    Follow-up date
                  </span>
                  <input
                    type="date"
                    value={
                      selectedApp.followUpDate
                        ? selectedApp.followUpDate.slice(0, 10)
                        : ""
                    }
                    onChange={(e) =>
                      void updateTrackedApplication(selectedApp.id, {
                        followUpDate: e.target.value || null,
                      })
                    }
                    className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 font-mono text-xs text-[var(--fg-primary)]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!selectedApp.submissionConfirmed && (
                  <button
                    type="button"
                    onClick={() =>
                      void updateTrackedApplication(selectedApp.id, {
                        status: "Submitted",
                        confirmSubmission: true,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Confirm I Submitted
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void updateTrackedApplication(selectedApp.id, {
                      followUpDone: !selectedApp.followUpDone,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedApp.followUpDone
                      ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {selectedApp.followUpDone
                    ? "Follow-up completed"
                    : "Mark follow-up done"}
                </button>

                {selectedApp.applicationUrl && (
                  <a
                    href={selectedApp.applicationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                  >
                    Official portal
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => void deleteTrackedApplication(selectedApp.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs font-medium text-[var(--status-danger-fg)] hover:border-[var(--status-danger-border)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-[var(--fg-secondary)]">
                  Notes
                </span>
                <textarea
                  rows={3}
                  defaultValue={selectedApp.notes}
                  key={selectedApp.id}
                  onBlur={(e) => {
                    if (e.target.value !== selectedApp.notes) {
                      void updateTrackedApplication(selectedApp.id, {
                        notes: e.target.value,
                      });
                    }
                  }}
                  placeholder="Add portal confirmation ID, interview prep, or follow-up details..."
                  className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs leading-relaxed text-[var(--fg-primary)] focus:border-[var(--fg-primary)] focus:outline-none"
                />
              </label>

              {selectedApp.prepData.interviewPrepChecklist &&
                selectedApp.prepData.interviewPrepChecklist.length > 0 && (
                  <div className="border-t border-[var(--border-primary)] pt-4">
                    <p className="text-xs font-semibold text-[var(--fg-primary)]">
                      Interview preparation topics
                    </p>
                    <ul className="mt-2 space-y-2 text-xs">
                      {selectedApp.prepData.interviewPrepChecklist.map(
                        (item, idx) => (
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
                        )
                      )}
                    </ul>
                  </div>
                )}

              <div className="border-t border-[var(--border-primary)] pt-4">
                <p className="text-xs font-semibold text-[var(--fg-primary)]">
                  Application history
                </p>
                <ol className="mt-3 space-y-3">
                  {selectedApp.history.map((ev) => (
                    <li key={ev.id} className="flex items-start gap-3 text-xs">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--fg-secondary)]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--fg-primary)]">
                            {ev.label}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[var(--fg-secondary)]">
                            {ev.date.slice(0, 10)}
                          </span>
                        </div>
                        {ev.note && (
                          <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">
                            {ev.note}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
