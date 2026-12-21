"use client";

import React, { useState } from "react";
import { Check, SlidersHorizontal } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FilterSelect } from "@/components/ui/filter-select";
import { useKokomi } from "@/context/kokomi-context";
import type {
  ExperienceLevelPreference,
  WorkMode,
} from "@/types/kokomi";

const WORK_MODES: WorkMode[] = ["Remote", "Hybrid", "On-site"];
const EMPLOYMENT_TYPES = ["Full-time", "Contract", "Part-time", "Internship"];
const EXP_LEVELS: ExperienceLevelPreference[] = [
  "",
  "Entry",
  "Mid",
  "Senior",
  "Staff+",
];

export function PreferencesSection({ onSaved }: { onSaved?: () => void } = {}) {
  const { profile, saveJobPreferences, notify } = useKokomi();
  const prefs = profile.jobPreferences;

  const [titlesText, setTitlesText] = useState(prefs.preferredTitles.join(", "));
  const [locationsText, setLocationsText] = useState(
    prefs.preferredLocations.join(", ")
  );
  const [workModes, setWorkModes] = useState<WorkMode[]>(prefs.workModes);
  const [experienceLevel, setExperienceLevel] =
    useState<ExperienceLevelPreference>(prefs.experienceLevel);
  const [employmentTypes, setEmploymentTypes] = useState<string[]>(
    prefs.employmentTypes
  );
  const [salaryInput, setSalaryInput] = useState(
    prefs.minExpectedSalary !== null ? String(prefs.minExpectedSalary) : ""
  );
  const [currency, setCurrency] = useState(prefs.salaryCurrency || "USD");
  const [saving, setSaving] = useState(false);

  const toggleWorkMode = (mode: WorkMode) => {
    setWorkModes((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  };

  const toggleEmpType = (type: string) => {
    setEmploymentTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const preferredTitles = titlesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const preferredLocations = locationsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const parsedSalary = salaryInput.trim()
      ? Math.max(0, Math.round(Number(salaryInput)))
      : null;

    if (salaryInput.trim() && Number.isNaN(parsedSalary)) {
      notify("Minimum expected salary must be a valid number", "warning");
      return;
    }

    setSaving(true);
    try {
      await saveJobPreferences({
        preferredTitles,
        preferredLocations,
        workModes,
        experienceLevel,
        employmentTypes,
        minExpectedSalary: parsedSalary,
        salaryCurrency: currency,
        confirmed: true,
      });
      onSaved?.();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save preferences",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-primary)] pb-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[var(--fg-secondary)]" />
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
              Job search preferences
            </h2>
            <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
              Target criteria saved to your profile for KOKOMI job discovery and
              scoring.
            </p>
          </div>
        </div>
        {prefs.confirmed && (
          <Badge tone="success">
            <Check className="h-3 w-3" />
            Saved
          </Badge>
        )}
      </div>

      <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="block font-medium text-[var(--fg-secondary)]">
              Preferred job titles (comma-separated)
            </span>
            <input
              type="text"
              value={titlesText}
              onChange={(e) => setTitlesText(e.target.value)}
              placeholder="e.g. Frontend Engineer, Full-Stack Developer"
              className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="block font-medium text-[var(--fg-secondary)]">
              Preferred locations (comma-separated)
            </span>
            <input
              type="text"
              value={locationsText}
              onChange={(e) => setLocationsText(e.target.value)}
              placeholder="e.g. San Francisco, Bengaluru, Remote"
              className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <span className="block font-medium text-[var(--fg-secondary)]">
              Work mode
            </span>
            <div className="flex flex-wrap gap-2">
              {WORK_MODES.map((mode) => {
                const active = workModes.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => toggleWorkMode(mode)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                        : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block font-medium text-[var(--fg-secondary)]">
              Employment type
            </span>
            <div className="flex flex-wrap gap-2">
              {EMPLOYMENT_TYPES.map((type) => {
                const active = employmentTypes.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => toggleEmpType(type)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                        : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block font-medium text-[var(--fg-secondary)]">
              Experience level
            </span>
            <FilterSelect
              fullWidth
              value={experienceLevel}
              onChange={(val) => setExperienceLevel(val)}
              ariaLabel="Preferred experience level"
              options={EXP_LEVELS.map((lvl) => ({
                value: lvl,
                label: lvl || "Select experience level",
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block font-medium text-[var(--fg-secondary)]">
              Minimum expected annual salary (optional)
            </span>
            <div className="flex items-center gap-2">
              <FilterSelect
                value={currency}
                onChange={(val) => setCurrency(val)}
                ariaLabel="Salary currency"
                options={[
                  { value: "USD", label: "USD" },
                  { value: "INR", label: "INR" },
                  { value: "EUR", label: "EUR" },
                  { value: "GBP", label: "GBP" },
                ]}
              />
              <input
                type="number"
                min={0}
                value={salaryInput}
                onChange={(e) => setSalaryInput(e.target.value)}
                placeholder="e.g. 120000"
                className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
              />
            </div>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving preferences..." : "Save job preferences"}
          </button>
        </div>
      </form>
    </Card>
  );
}
