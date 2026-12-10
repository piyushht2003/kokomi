"use client";

import React, { useState } from "react";
import { Building2, Check, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useKokomi } from "@/context/kokomi-context";
import type { ExperienceItem } from "@/types/kokomi";

interface ExpFormState {
  company: string;
  jobTitle: string;
  employmentType: string;
  duration: string;
  responsibilitiesText: string;
}

const EMPTY_EXP: ExpFormState = {
  company: "",
  jobTitle: "",
  employmentType: "",
  duration: "",
  responsibilitiesText: "",
};

export function ExperienceSection() {
  const { profile, addExperience, updateExperience, deleteExperience, notify } =
    useKokomi();

  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ExpFormState>(EMPTY_EXP);
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_EXP);
    setAdding(true);
  };

  const openEdit = (item: ExperienceItem) => {
    setAdding(false);
    setEditingId(item.id);
    setForm({
      company: item.company,
      jobTitle: item.jobTitle,
      employmentType: item.employmentType,
      duration: item.duration,
      responsibilitiesText: item.responsibilities.join("\n"),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim() || !form.jobTitle.trim()) {
      notify("Company and job title are required", "warning");
      return;
    }
    const responsibilities = form.responsibilitiesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (editingId) {
        await updateExperience(editingId, {
          company: form.company,
          jobTitle: form.jobTitle,
          employmentType: form.employmentType,
          duration: form.duration,
          responsibilities,
          confirmed: true,
        });
        setEditingId(null);
      } else {
        await addExperience({
          company: form.company,
          jobTitle: form.jobTitle,
          employmentType: form.employmentType,
          duration: form.duration,
          responsibilities,
          confirmed: true,
        });
        setAdding(false);
      }
      setForm(EMPTY_EXP);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save experience",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  };

  const renderForm = () => (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-primary)] p-4 text-xs"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Job title *
          </span>
          <input
            required
            value={form.jobTitle}
            onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
            placeholder="e.g. Software Engineer"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Company *
          </span>
          <input
            required
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            placeholder="Company name"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Employment type
          </span>
          <input
            value={form.employmentType}
            onChange={(e) =>
              setForm({ ...form, employmentType: e.target.value })
            }
            placeholder="Full-time, Internship, Contract..."
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Duration
          </span>
          <input
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
            placeholder="e.g. May 2024 — Present"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="block font-medium text-[var(--fg-secondary)]">
          Responsibilities (one per line)
        </span>
        <textarea
          rows={4}
          value={form.responsibilitiesText}
          onChange={(e) =>
            setForm({ ...form, responsibilitiesText: e.target.value })
          }
          placeholder="Built REST APIs in Node.js&#10;Improved query latency by 35%"
          className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-2.5 text-xs leading-relaxed text-[var(--fg-primary)]"
        />
      </label>
      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[var(--fg-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-primary)]"
        >
          {saving ? "Saving..." : "Save & confirm"}
        </button>
        <button
          type="button"
          onClick={() => {
            setAdding(false);
            setEditingId(null);
          }}
          className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-secondary)]"
        >
          Cancel
        </button>
      </div>
    </form>
  );

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[var(--fg-secondary)]" />
          <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
            Work experience
          </h2>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add experience
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {adding && renderForm()}

        {profile.experience.length === 0 && !adding ? (
          <div className="rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] p-5 text-center text-xs text-[var(--fg-secondary)]">
            No work experience entries yet. Upload a PDF resume or click Add
            experience.
          </div>
        ) : (
          profile.experience.map((exp) =>
            editingId === exp.id ? (
              <div key={exp.id}>{renderForm()}</div>
            ) : (
              <div
                key={exp.id}
                className={`rounded-xl p-4 ${
                  exp.confirmed
                    ? "border border-[var(--border-primary)] bg-[var(--bg-primary)]"
                    : "border border-dashed border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]/40"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--fg-primary)]">
                        {exp.jobTitle || "Role unspecified"}
                      </p>
                      <Badge tone={exp.confirmed ? "success" : "warning"}>
                        {exp.confirmed ? (
                          <>
                            <Check className="h-3 w-3" />
                            Confirmed
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3" />
                            AI-extracted
                          </>
                        )}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
                      {exp.company || "Company unspecified"}
                      {exp.employmentType ? ` · ${exp.employmentType}` : ""}
                      {exp.duration ? (
                        <span className="font-mono"> · {exp.duration}</span>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!exp.confirmed && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateExperience(exp.id, { confirmed: true })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 text-xs font-medium text-[var(--status-success-fg)]"
                      >
                        <Check className="h-3 w-3" />
                        Confirm
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(exp)}
                      aria-label={`Edit ${exp.jobTitle}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteExperience(exp.id)}
                      aria-label={`Delete ${exp.jobTitle}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--status-danger-fg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {exp.responsibilities.length > 0 && (
                  <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {exp.responsibilities.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--fg-secondary)]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          )
        )}
      </div>
    </Card>
  );
}
