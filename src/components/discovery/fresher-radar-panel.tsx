"use client";

import React, { useState } from "react";
import {
  ExternalLink,
  Radar,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OpportunityCard } from "@/components/discovery/opportunity-card";
import { useKokomi } from "@/context/kokomi-context";
import type {
  DiscoveredOpportunity,
  FresherRadarVisibilityState,
  WatchlistCompanyItem,
} from "@/types/kokomi";

export function ExperienceConfirmationPrompt({
  reason,
}: {
  reason: string;
}) {
  const { savePersonalProfile, notify } = useKokomi();
  const [yearsInput, setYearsInput] = useState("");
  const [fresherChoice, setFresherChoice] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = yearsInput.trim() === "" ? null : Number(yearsInput);
    if (num === null || Number.isNaN(num) || num < 0) {
      notify("Enter your years of professional experience (0 or higher)", "warning");
      return;
    }
    if (num === 0 && fresherChoice === null) {
      notify(
        "Select whether you identify as a fresher seeking campus/off-campus drives",
        "warning"
      );
      return;
    }

    setSaving(true);
    try {
      await savePersonalProfile({
        yearsExperience: Math.round(num),
        identifiesAsFresher: num >= 1 ? false : fresherChoice,
        experienceConfirmed: true,
      });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not save experience status",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-dashed border-[var(--status-warning-border)] bg-[var(--bg-secondary)] p-6">
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warning-fg)]" />
        <div className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg-primary)]">
              Confirm professional experience for Fresher Hiring Radar
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
              {reason} KOKOMI does not infer experience from graduation year or
              internships.
            </p>
          </div>

          <form onSubmit={handleConfirm} className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                <span className="font-medium text-[var(--fg-secondary)]">
                  Professional full-time experience (years):
                </span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={yearsInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setYearsInput(val);
                    if (val !== "" && Number(val) >= 1) {
                      setFresherChoice(false);
                    }
                  }}
                  placeholder="0"
                  className="h-9 w-24 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
                />
              </label>
            </div>

            {yearsInput.trim() === "0" && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setFresherChoice(true)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    fresherChoice === true
                      ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                  }`}
                >
                  Yes, I identify as a fresher (show Radar)
                </button>
                <button
                  type="button"
                  onClick={() => setFresherChoice(false)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    fresherChoice === false
                      ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                  }`}
                >
                  No, hide Fresher Hiring Radar
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Confirm experience level"}
            </button>
          </form>
        </div>
      </div>
    </Card>
  );
}

export function FresherRadarPanel({
  visibility,
  opportunities,
  watchlist,
  onSync,
  syncing,
}: {
  visibility: FresherRadarVisibilityState;
  opportunities: DiscoveredOpportunity[];
  watchlist: WatchlistCompanyItem[];
  onSync: () => void;
  syncing: boolean;
}) {
  if (!visibility.visible) {
    return <ExperienceConfirmationPrompt reason={visibility.reason} />;
  }

  const fresherTargets = watchlist.filter((w) => w.isFresherTarget && w.enabled);

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-col gap-3 border-b border-[var(--border-primary)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Radar className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-primary)]" />
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                Fresher Hiring Radar
              </h2>
              <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
                Monitoring official graduate programmes, NQT/ASE/GenC/Exceller
                campaigns, and entry-level roles. Watchlist entries are monitoring
                targets, not assumptions that a drive is currently open.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={onSync}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
            />
            Check campaigns
          </button>
        </div>

        {/* Monitored Programme Targets */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {fresherTargets.map((target) => (
            <div
              key={target.id}
              className="flex flex-col justify-between rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--fg-primary)]">
                    {target.name}
                  </span>
                  <Badge
                    tone={
                      target.lastStatus === "ok"
                        ? "success"
                        : target.lastStatus === "restricted" ||
                            target.lastStatus === "error" ||
                            target.lastStatus === "unreachable"
                          ? "warning"
                          : "muted"
                    }
                    mono
                  >
                    {target.lastStatus}
                  </Badge>
                </div>
                {target.programmes.length > 0 && (
                  <p className="mt-1 text-[11px] text-[var(--fg-secondary)]">
                    {target.programmes.join(" · ")}
                  </p>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-primary)] pt-2 text-[11px]">
                <span className="truncate text-[var(--fg-secondary)]">
                  {target.lastCheckedAt
                    ? `Checked ${target.lastCheckedAt.slice(0, 10)}`
                    : "Not checked yet"}
                </span>
                <a
                  href={target.careerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--fg-primary)] hover:underline"
                >
                  Portal
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {opportunities.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-[var(--fg-primary)]">
            No live fresher drives or entry-level campaigns detected yet
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Click &ldquo;Sync sources&rdquo; to check Amazon Jobs, Greenhouse,
            Lever, Ashby, Hacker News, and official career portals — or submit a
            public hiring announcement URL.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {opportunities.map((opp) => (
            <OpportunityCard key={opp.id} opportunity={opp} />
          ))}
        </div>
      )}
    </div>
  );
}
