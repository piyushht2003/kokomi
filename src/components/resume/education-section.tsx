"use client";

import React, { useState } from "react";
import { BookOpen, Check, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useKokomi } from "@/context/kokomi-context";
import type { EducationItem } from "@/types/kokomi";

interface EduFormState {
  institution: string;
  degree: string;
  graduationYear: string;
  gradeOrCgpa: string;
}

const EMPTY_EDU: EduFormState = {
  institution: "",
  degree: "",
  graduationYear: "",
  gradeOrCgpa: "",
};

export function EducationSection() {
  const { profile, addEducation, updateEducation, deleteEducation, notify } =
    useKokomi();

  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EduFormState>(EMPTY_EDU);
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_EDU);
    setAdding(true);
  };

  const openEdit = (item: EducationItem) => {
    setAdding(false);
    setEditingId(item.id);
    setForm({
      institution: item.institution,
      degree: item.degree,
      graduationYear: item.graduationYear,
      gradeOrCgpa: item.gradeOrCgpa,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.institution.trim() || !form.degree.trim()) {
      notify("Institution and degree are required", "warning");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateEducation(editingId, {
          ...form,
          confirmed: true,
        });
        setEditingId(null);
      } else {
        await addEducation({
          ...form,
          confirmed: true,
        });
        setAdding(false);
      }
      setForm(EMPTY_EDU);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save education",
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
            Institution *
          </span>
          <input
            required
            value={form.institution}
            onChange={(e) => setForm({ ...form, institution: e.target.value })}
            placeholder="University or college"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Degree / program *
          </span>
          <input
            required
            value={form.degree}
            onChange={(e) => setForm({ ...form, degree: e.target.value })}
            placeholder="e.g. B.Tech in Computer Science"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Graduation year / period
          </span>
          <input
            value={form.graduationYear}
            onChange={(e) =>
              setForm({ ...form, graduationYear: e.target.value })
            }
            placeholder="e.g. 2025 or 2021 — 2025"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            CGPA or percentage
          </span>
          <input
            value={form.gradeOrCgpa}
            onChange={(e) => setForm({ ...form, gradeOrCgpa: e.target.value })}
            placeholder="e.g. 8.9 / 10 or 91%"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
          />
        </label>
      </div>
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
          <BookOpen className="h-4 w-4 text-[var(--fg-secondary)]" />
          <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
            Education
          </h2>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add education
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {adding && renderForm()}

        {profile.education.length === 0 && !adding ? (
          <div className="rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] p-5 text-center text-xs text-[var(--fg-secondary)]">
            No education records yet. Upload a PDF resume or click Add
            education.
          </div>
        ) : (
          profile.education.map((edu) =>
            editingId === edu.id ? (
              <div key={edu.id}>{renderForm()}</div>
            ) : (
              <div
                key={edu.id}
                className={`flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-start sm:justify-between ${
                  edu.confirmed
                    ? "border border-[var(--border-primary)] bg-[var(--bg-primary)]"
                    : "border border-dashed border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]/40"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--fg-primary)]">
                      {edu.degree || "Degree unspecified"}
                    </p>
                    <Badge tone={edu.confirmed ? "success" : "warning"}>
                      {edu.confirmed ? (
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
                  <p className="text-xs text-[var(--fg-secondary)]">
                    {edu.institution}
                    {edu.graduationYear ? ` · ${edu.graduationYear}` : ""}
                    {edu.gradeOrCgpa ? ` · ${edu.gradeOrCgpa}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!edu.confirmed && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateEducation(edu.id, { confirmed: true })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 text-xs font-medium text-[var(--status-success-fg)]"
                    >
                      <Check className="h-3 w-3" />
                      Confirm
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(edu)}
                    aria-label={`Edit ${edu.degree}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteEducation(edu.id)}
                    aria-label={`Delete ${edu.degree}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--status-danger-fg)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          )
        )}
      </div>
    </Card>
  );
}
