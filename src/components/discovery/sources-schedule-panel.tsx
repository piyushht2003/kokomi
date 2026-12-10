"use client";

import React, { useState } from "react";
import { Bell, CheckCheck, Clock, Globe, Link2, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { FilterSelect } from "@/components/ui/filter-select";
import { useKokomi } from "@/context/kokomi-context";
import type {
  DiscoveryAlertItem,
  DiscoveryScheduleConfig,
  DiscoverySourceStatusItem,
} from "@/types/kokomi";

function accessTone(status: DiscoverySourceStatusItem["accessStatus"]): BadgeTone {
  switch (status) {
    case "ok":
    case "connected":
      return "success";
    case "credentials_required":
    case "access_restricted":
      return "warning";
    case "error":
      return "danger";
    default:
      return "muted";
  }
}

export function SourcesSchedulePanel({
  sources,
  schedule,
  alerts,
  onSyncSource,
  syncing,
}: {
  sources: DiscoverySourceStatusItem[];
  schedule: DiscoveryScheduleConfig;
  alerts: DiscoveryAlertItem[];
  onSyncSource: (sourceId: string) => void;
  syncing: boolean;
}) {
  const {
    toggleSourceEnabled,
    updateDiscoverySchedule,
    submitAnnouncementUrl,
    markAlertsRead,
    notify,
  } = useKokomi();

  const [intervalMinutes, setIntervalMinutes] = useState(
    String(schedule.intervalMinutes)
  );
  const [postUrl, setPostUrl] = useState("");
  const [postCompany, setPostCompany] = useState("");
  const [postTitle, setPostTitle] = useState("");
  const [postApplyUrl, setPostApplyUrl] = useState("");
  const [postNotes, setPostNotes] = useState("");
  const [submittingUrl, setSubmittingUrl] = useState(false);

  const handleSubmitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postUrl.trim()) return;
    setSubmittingUrl(true);
    try {
      const res = await submitAnnouncementUrl({
        url: postUrl.trim(),
        company: postCompany.trim() || undefined,
        title: postTitle.trim() || undefined,
        officialApplicationUrl: postApplyUrl.trim() || undefined,
        notes: postNotes.trim() || undefined,
      });
      if (res.inspectionNotice) {
        notify(res.inspectionNotice, "neutral");
      }
      setPostUrl("");
      setPostCompany("");
      setPostTitle("");
      setPostApplyUrl("");
      setPostNotes("");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not submit URL",
        "danger"
      );
    } finally {
      setSubmittingUrl(false);
    }
  };

  const unreadCount = alerts.filter((a) => !a.isRead).length;

  return (
    <div className="space-y-6">
      {/* Manual URL Submission (for LinkedIn, X, Reddit, or direct announcements) */}
      <Card className="p-5">
        <div className="flex items-center gap-2 border-b border-[var(--border-primary)] pb-3.5">
          <Link2 className="h-4 w-4 text-[var(--fg-secondary)]" />
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
              Submit hiring post or job URL
            </h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Evaluate any public LinkedIn, X, Reddit, or company career link
              without bypassing platform restrictions.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitUrl} className="mt-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              type="url"
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
              placeholder="Announcement URL (e.g. https://linkedin.com/posts/... or https://x.com/...)"
              className="h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)] sm:col-span-2"
            />
            <input
              value={postCompany}
              onChange={(e) => setPostCompany(e.target.value)}
              placeholder="Company name (optional)"
              className="h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
            />
            <input
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Role / drive title (optional)"
              className="h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
            />
            <input
              type="url"
              value={postApplyUrl}
              onChange={(e) => setPostApplyUrl(e.target.value)}
              placeholder="Official application link if separate (optional)"
              className="h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)] sm:col-span-2"
            />
          </div>
          <textarea
            rows={2}
            value={postNotes}
            onChange={(e) => setPostNotes(e.target.value)}
            placeholder="Paste hiring post text or eligibility details for parsing and fraud checks (optional)..."
            className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs text-[var(--fg-primary)]"
          />
          <button
            type="submit"
            disabled={submittingUrl}
            className="rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] disabled:opacity-50"
          >
            {submittingUrl ? "Analyzing..." : "Verify & save announcement"}
          </button>
        </form>
      </Card>

      {/* Scheduled Checks & Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2 border-b border-[var(--border-primary)] pb-3.5">
            <Clock className="h-4 w-4 text-[var(--fg-secondary)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                Local periodic discovery schedule
              </h2>
              <p className="text-xs text-[var(--fg-secondary)]">
                Runs only while the local KOKOMI server process is active.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <FilterSelect
              value={intervalMinutes}
              onChange={(val) => {
                setIntervalMinutes(val);
                void updateDiscoverySchedule(
                  schedule.scheduleEnabled,
                  Number(val)
                );
              }}
              ariaLabel="Check interval"
              options={[
                { value: "15", label: "Every 15 minutes" },
                { value: "30", label: "Every 30 minutes" },
                { value: "60", label: "Every 1 hour" },
                { value: "180", label: "Every 3 hours" },
              ]}
            />
            <button
              type="button"
              onClick={() =>
                void updateDiscoverySchedule(
                  !schedule.scheduleEnabled,
                  Number(intervalMinutes)
                )
              }
              className={`rounded-lg border px-3.5 py-2 text-xs font-medium ${
                schedule.scheduleEnabled
                  ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-primary)]"
              }`}
            >
              {schedule.scheduleEnabled
                ? "Periodic checks: On"
                : "Periodic checks: Off"}
            </button>
          </div>

          <p className="font-mono text-[11px] text-[var(--fg-secondary)]">
            Last full sync:{" "}
            {schedule.lastRunAt
              ? schedule.lastRunAt.slice(0, 19).replace("T", " ")
              : "Never run yet"}
          </p>
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-3.5">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[var(--fg-secondary)]" />
              <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                Discovery alerts ({unreadCount} unread)
              </h2>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAlertsRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-primary)] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {alerts.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--fg-secondary)]">
                No discovery alerts yet. Run a source sync to detect new drives
                and vacancies.
              </p>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-lg border p-3 text-xs ${
                    alert.isRead
                      ? "border-[var(--border-primary)] bg-[var(--bg-primary)] opacity-75"
                      : "border-[var(--border-strong)] bg-[var(--bg-secondary)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--fg-primary)]">
                      {alert.title}
                    </span>
                    <span className="font-mono text-[10.5px] text-[var(--fg-secondary)]">
                      {alert.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--fg-secondary)]">
                    {alert.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Independent Source Adapters Status */}
      <Card className="p-5">
        <div className="flex items-center gap-2 border-b border-[var(--border-primary)] pb-3.5">
          <Globe className="h-4 w-4 text-[var(--fg-secondary)]" />
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
              Source adapters &amp; API access status
            </h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Independent status per source. Failures or credential gaps are
              isolated and never stop other integrations.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {sources.map((src) => (
            <div
              key={src.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4 text-xs"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--fg-primary)]">
                      {src.displayName}
                    </span>
                    <Badge tone={accessTone(src.accessStatus)} mono>
                      {src.accessStatus}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={syncing || !src.enabled}
                      onClick={() => onSyncSource(src.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2 py-1 text-[11px] font-medium text-[var(--fg-primary)] disabled:opacity-40"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Sync
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void toggleSourceEnabled(src.id, !src.enabled)
                      }
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                        src.enabled
                          ? "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-primary)]"
                          : "border-[var(--border-primary)] bg-[var(--bg-muted)] text-[var(--fg-secondary)]"
                      }`}
                    >
                      {src.enabled ? "Enabled" : "Disabled"}
                    </button>
                  </div>
                </div>

                {src.statusMessage && (
                  <p className="text-[11px] leading-relaxed text-[var(--fg-secondary)]">
                    {src.statusMessage}
                  </p>
                )}
                {src.lastError && (
                  <p className="font-mono text-[11px] text-[var(--status-danger-fg)]">
                    Error: {src.lastError}
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-primary)] pt-2 font-mono text-[10.5px] text-[var(--fg-secondary)]">
                <span>Last retrieved: {src.lastRetrievedCount}</span>
                <span>
                  {src.lastSuccessAt
                    ? `Synced ${src.lastSuccessAt.slice(0, 16).replace("T", " ")}`
                    : "No sync completed yet"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
