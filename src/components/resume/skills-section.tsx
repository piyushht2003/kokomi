"use client";

import React, { useState } from "react";
import { Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FilterSelect } from "@/components/ui/filter-select";
import { useKokomi } from "@/context/kokomi-context";
import type { SkillCategory, SkillProficiency } from "@/types/kokomi";

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  programming_language: "Programming languages",
  framework: "Frameworks",
  library: "Libraries",
  database: "Databases",
  developer_tool: "Developer tools",
  other: "Other",
};

const CATEGORY_ORDER: SkillCategory[] = [
  "programming_language",
  "framework",
  "library",
  "database",
  "developer_tool",
  "other",
];

type ProficiencySelectVal = "unset" | SkillProficiency;

export function SkillsSection() {
  const { profile, addSkill, updateSkill, deleteSkill, notify } = useKokomi();

  const [nameInput, setNameInput] = useState("");
  const [categoryInput, setCategoryInput] = useState<SkillCategory>(
    "programming_language"
  );
  const [proficiencyInput, setProficiencyInput] =
    useState<ProficiencySelectVal>("unset");
  const [submitting, setSubmitting] = useState(false);

  const unconfirmedCount = profile.skills.filter((s) => !s.confirmed).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSubmitting(true);
    try {
      await addSkill({
        name: nameInput.trim(),
        category: categoryInput,
        proficiency: proficiencyInput === "unset" ? null : proficiencyInput,
        confirmed: true,
      });
      setNameInput("");
      setProficiencyInput("unset");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not add skill",
        "danger"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-primary)] pb-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
            Skills & proficiency
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
            Confirm extracted skills and assign your real proficiency level
            (Beginner, Intermediate, or Advanced).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="muted" mono>
            {profile.skills.filter((s) => s.confirmed).length} confirmed
          </Badge>
          {unconfirmedCount > 0 && (
            <Badge tone="warning" mono>
              {unconfirmedCount} to review
            </Badge>
          )}
        </div>
      </div>

      {/* Add Skill Form */}
      <form
        onSubmit={handleAdd}
        className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          placeholder="Add skill (e.g. TypeScript, PostgreSQL, Docker)..."
          aria-label="New skill name"
          className="h-9 w-full min-w-0 shrink-0 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:border-[var(--fg-primary)] focus:outline-none sm:w-auto sm:flex-1"
        />
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            value={categoryInput}
            onChange={(val) => setCategoryInput(val)}
            ariaLabel="Skill category"
            options={CATEGORY_ORDER.map((c) => ({
              value: c,
              label: CATEGORY_LABELS[c],
            }))}
          />
          <FilterSelect
            value={proficiencyInput}
            onChange={(val) => setProficiencyInput(val)}
            ariaLabel="Skill proficiency"
            options={[
              { value: "unset", label: "Proficiency: Unset" },
              { value: "Beginner", label: "Beginner" },
              { value: "Intermediate", label: "Intermediate" },
              { value: "Advanced", label: "Advanced" },
            ]}
          />
          <button
            type="submit"
            disabled={submitting || !nameInput.trim()}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--fg-primary)] px-3.5 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            Add skill
          </button>
        </div>
      </form>

      {profile.skills.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] p-5 text-center text-xs text-[var(--fg-secondary)]">
          No skills added yet. Upload a PDF resume or add skills manually above.
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {CATEGORY_ORDER.map((cat) => {
            const group = profile.skills.filter((s) => s.category === cat);
            if (group.length === 0) return null;

            return (
              <div key={cat} className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--fg-secondary)]">
                  {CATEGORY_LABELS[cat]}
                </p>
                <div className="space-y-2">
                  {group.map((skill) => (
                    <div
                      key={skill.id}
                      className={`flex flex-col gap-2.5 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between ${
                        skill.confirmed
                          ? "border border-[var(--border-primary)] bg-[var(--bg-primary)]"
                          : "border border-dashed border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]/40"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--fg-primary)]">
                          {skill.name}
                        </span>
                        <Badge tone={skill.confirmed ? "success" : "warning"}>
                          {skill.confirmed ? (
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

                      <div className="flex flex-wrap items-center gap-2">
                        <FilterSelect
                          size="sm"
                          align="right"
                          value={skill.proficiency ?? "unset"}
                          onChange={(val) =>
                            void updateSkill(skill.id, {
                              proficiency:
                                val === "unset"
                                  ? null
                                  : (val as SkillProficiency),
                              confirmed: true,
                            })
                          }
                          ariaLabel={`Proficiency for ${skill.name}`}
                          options={[
                            { value: "unset", label: "Set proficiency" },
                            { value: "Beginner", label: "Beginner" },
                            { value: "Intermediate", label: "Intermediate" },
                            { value: "Advanced", label: "Advanced" },
                          ]}
                        />

                        {!skill.confirmed && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateSkill(skill.id, { confirmed: true })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 text-xs font-medium text-[var(--status-success-fg)] hover:opacity-90"
                          >
                            <Check className="h-3 w-3" />
                            Confirm
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void deleteSkill(skill.id)}
                          aria-label={`Remove ${skill.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--status-danger-fg)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
