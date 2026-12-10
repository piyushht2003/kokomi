"use client";

import React, { useState } from "react";
import {
  Check,
  ExternalLink,
  FolderCode,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useKokomi } from "@/context/kokomi-context";
import type { ProjectItem } from "@/types/kokomi";

interface ProjFormState {
  name: string;
  description: string;
  technologiesText: string;
  githubUrl: string;
  liveUrl: string;
}

const EMPTY_PROJ: ProjFormState = {
  name: "",
  description: "",
  technologiesText: "",
  githubUrl: "",
  liveUrl: "",
};

export function ProjectsSection() {
  const { profile, addProject, updateProject, deleteProject, notify } =
    useKokomi();

  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjFormState>(EMPTY_PROJ);
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_PROJ);
    setAdding(true);
  };

  const openEdit = (item: ProjectItem) => {
    setAdding(false);
    setEditingId(item.id);
    setForm({
      name: item.name,
      description: item.description,
      technologiesText: item.technologies.join(", "),
      githubUrl: item.githubUrl,
      liveUrl: item.liveUrl,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notify("Project name is required", "warning");
      return;
    }
    const technologies = form.technologiesText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (editingId) {
        await updateProject(editingId, {
          name: form.name,
          description: form.description,
          technologies,
          githubUrl: form.githubUrl,
          liveUrl: form.liveUrl,
          confirmed: true,
        });
        setEditingId(null);
      } else {
        await addProject({
          name: form.name,
          description: form.description,
          technologies,
          githubUrl: form.githubUrl,
          liveUrl: form.liveUrl,
          confirmed: true,
        });
        setAdding(false);
      }
      setForm(EMPTY_PROJ);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save project",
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
            Project name *
          </span>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. KOKOMI"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Technologies used (comma-separated)
          </span>
          <input
            value={form.technologiesText}
            onChange={(e) =>
              setForm({ ...form, technologiesText: e.target.value })
            }
            placeholder="TypeScript, Next.js, SQLite"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            GitHub link
          </span>
          <input
            value={form.githubUrl}
            onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
            placeholder="https://github.com/user/repo"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium text-[var(--fg-secondary)]">
            Live deployment link
          </span>
          <input
            value={form.liveUrl}
            onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
            placeholder="https://project.app"
            className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="block font-medium text-[var(--fg-secondary)]">
          Description
        </span>
        <textarea
          rows={3}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="What did you build and what impact did it have?"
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
          <FolderCode className="h-4 w-4 text-[var(--fg-secondary)]" />
          <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
            Projects
          </h2>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add project
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {adding && renderForm()}

        {profile.projects.length === 0 && !adding ? (
          <div className="rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] p-5 text-center text-xs text-[var(--fg-secondary)]">
            No projects added yet. Upload a PDF resume or click Add project.
          </div>
        ) : (
          profile.projects.map((proj) =>
            editingId === proj.id ? (
              <div key={proj.id}>{renderForm()}</div>
            ) : (
              <div
                key={proj.id}
                className={`rounded-xl p-4 ${
                  proj.confirmed
                    ? "border border-[var(--border-primary)] bg-[var(--bg-primary)]"
                    : "border border-dashed border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]/40"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--fg-primary)]">
                      {proj.name}
                    </p>
                    <Badge tone={proj.confirmed ? "success" : "warning"}>
                      {proj.confirmed ? (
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

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!proj.confirmed && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateProject(proj.id, { confirmed: true })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 text-xs font-medium text-[var(--status-success-fg)]"
                      >
                        <Check className="h-3 w-3" />
                        Confirm
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(proj)}
                      aria-label={`Edit ${proj.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteProject(proj.id)}
                      aria-label={`Delete ${proj.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--status-danger-fg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {proj.description && (
                  <p className="mt-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {proj.description}
                  </p>
                )}

                {proj.technologies.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {proj.technologies.map((tech) => (
                      <Badge key={tech} tone="neutral" mono>
                        {tech}
                      </Badge>
                    ))}
                  </div>
                )}

                {(proj.githubUrl || proj.liveUrl) && (
                  <div className="mt-3 flex flex-wrap gap-4 text-xs">
                    {proj.githubUrl && (
                      <a
                        href={proj.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-primary)] hover:underline"
                      >
                        GitHub
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {proj.liveUrl && (
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-primary)] hover:underline"
                      >
                        Live demo
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            )
          )
        )}
      </div>
    </Card>
  );
}
