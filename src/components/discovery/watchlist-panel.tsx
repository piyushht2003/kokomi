"use client";

import React, { useState } from "react";
import { Building2, ExternalLink, Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FilterSelect } from "@/components/ui/filter-select";
import { useKokomi } from "@/context/kokomi-context";
import type { WatchlistCompanyItem } from "@/types/kokomi";

type ProviderOption =
  | "company_career"
  | "greenhouse"
  | "lever"
  | "ashby"
  | "amazon_jobs";

export function WatchlistPanel({
  watchlist,
}: {
  watchlist: WatchlistCompanyItem[];
}) {
  const {
    addWatchlistCompany,
    toggleWatchlistCompany,
    removeWatchlistCompany,
    notify,
  } = useKokomi();

  const [name, setName] = useState("");
  const [careerUrl, setCareerUrl] = useState("");
  const [atsProvider, setAtsProvider] =
    useState<ProviderOption>("company_career");
  const [atsBoardToken, setAtsBoardToken] = useState("");
  const [programmesText, setProgrammesText] = useState("");
  const [isFresherTarget, setIsFresherTarget] = useState(true);
  const [adding, setAdding] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !careerUrl.trim()) {
      notify("Company name and official career URL are required", "warning");
      return;
    }
    setAdding(true);
    try {
      await addWatchlistCompany({
        name: name.trim(),
        careerUrl: careerUrl.trim(),
        atsProvider,
        atsBoardToken: atsBoardToken.trim(),
        programmes: programmesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        isFresherTarget,
      });
      setName("");
      setCareerUrl("");
      setAtsBoardToken("");
      setProgrammesText("");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not add company",
        "danger"
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex items-center gap-2 border-b border-[var(--border-primary)] pb-3.5">
          <Building2 className="h-4 w-4 text-[var(--fg-secondary)]" />
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
              Add company to watchlist
            </h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Monitor official career pages or public Greenhouse / Lever / Ashby
              ATS boards.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="mt-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Company name (e.g. Figma)"
              className="h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
            />
            <input
              required
              type="url"
              value={careerUrl}
              onChange={(e) => setCareerUrl(e.target.value)}
              placeholder="Official careers URL (https://...)"
              className="h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
            />
            <FilterSelect
              fullWidth
              value={atsProvider}
              onChange={(val) => setAtsProvider(val)}
              ariaLabel="ATS provider"
              options={[
                { value: "company_career", label: "Official Career Page" },
                { value: "greenhouse", label: "Greenhouse Board" },
                { value: "lever", label: "Lever Board" },
                { value: "ashby", label: "Ashby Board" },
              ]}
            />
            <input
              value={atsBoardToken}
              onChange={(e) => setAtsBoardToken(e.target.value)}
              placeholder="ATS token (e.g. figma, stripe)"
              disabled={atsProvider === "company_career"}
              className="h-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)] disabled:opacity-45"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              value={programmesText}
              onChange={(e) => setProgrammesText(e.target.value)}
              placeholder="Programmes / keywords to track (comma-separated, e.g. New Grad, Graduate Trainee)"
              className="h-9 w-full min-w-0 shrink-0 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)] sm:w-auto sm:flex-1"
            />
            <label className="inline-flex items-center gap-2 text-xs text-[var(--fg-primary)]">
              <input
                type="checkbox"
                checked={isFresherTarget}
                onChange={(e) => setIsFresherTarget(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>Fresher / graduate target</span>
            </label>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-4 text-xs font-medium text-[var(--bg-primary)] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {adding ? "Adding..." : "Add company"}
            </button>
          </div>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {watchlist.map((item) => (
          <Card key={item.id} className="flex flex-col justify-between p-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--fg-primary)]">
                      {item.name}
                    </span>
                    <Badge tone="muted" mono>
                      {item.atsProvider}
                      {item.atsBoardToken ? `:${item.atsBoardToken}` : ""}
                    </Badge>
                    {item.isFresherTarget && (
                      <Badge tone="neutral">Fresher radar</Badge>
                    )}
                  </div>
                  {item.programmes.length > 0 && (
                    <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                      {item.programmes.join(" · ")}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void toggleWatchlistCompany(item.id, !item.enabled)
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      item.enabled
                        ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                        : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                    }`}
                  >
                    {item.enabled ? "Monitoring" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeWatchlistCompany(item.id)}
                    aria-label={`Remove ${item.name} from watchlist`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] hover:text-[var(--status-danger-fg)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {item.lastNote && (
                <p className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-[11px] leading-relaxed text-[var(--fg-secondary)]">
                  {item.lastNote}
                </p>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--border-primary)] pt-2.5 text-[11px]">
              <span className="font-mono text-[var(--fg-secondary)]">
                {item.lastCheckedAt
                  ? `Checked ${item.lastCheckedAt.slice(0, 16).replace("T", " ")}`
                  : "Pending first sync"}
              </span>
              <a
                href={item.careerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--fg-primary)] hover:underline"
              >
                Official careers
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
