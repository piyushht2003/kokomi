"use client";

import React, { useState } from "react";
import { Check, Pencil, Sparkles, User } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useKokomi } from "@/context/kokomi-context";

export function PersonalInfoSection() {
  const { profile, savePersonalProfile, notify } = useKokomi();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: profile.fullName,
    headline: profile.headline,
    email: profile.email,
    phone: profile.phone,
    currentLocation: profile.currentLocation,
    portfolioUrl: profile.portfolioUrl,
    githubUrl: profile.githubUrl,
    linkedinUrl: profile.linkedinUrl,
    yearsExperience:
      profile.yearsExperience !== null ? String(profile.yearsExperience) : "",
    identifiesAsFresher: profile.identifiesAsFresher,
    summary: profile.summary,
  });

  const startEditing = () => {
    setForm({
      fullName: profile.fullName,
      headline: profile.headline,
      email: profile.email,
      phone: profile.phone,
      currentLocation: profile.currentLocation,
      portfolioUrl: profile.portfolioUrl,
      githubUrl: profile.githubUrl,
      linkedinUrl: profile.linkedinUrl,
      yearsExperience:
        profile.yearsExperience !== null ? String(profile.yearsExperience) : "",
      identifiesAsFresher: profile.identifiesAsFresher,
      summary: profile.summary,
    });
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedYears = form.yearsExperience.trim();
    const parsedYears =
      trimmedYears === "" ? null : Math.max(0, Math.round(Number(trimmedYears)));

    if (parsedYears !== null && Number.isNaN(parsedYears)) {
      notify("Years of professional experience must be a valid number", "warning");
      return;
    }

    if (parsedYears === 0 && form.identifiesAsFresher === null) {
      notify(
        "Please select whether you identify as a fresher for 0 years experience",
        "warning"
      );
      return;
    }

    const expConfirmed =
      parsedYears !== null &&
      (parsedYears >= 1 || form.identifiesAsFresher !== null);

    setSaving(true);
    try {
      await savePersonalProfile({
        fullName: form.fullName,
        headline: form.headline,
        email: form.email,
        phone: form.phone,
        currentLocation: form.currentLocation,
        portfolioUrl: form.portfolioUrl,
        githubUrl: form.githubUrl,
        linkedinUrl: form.linkedinUrl,
        summary: form.summary,
        yearsExperience: parsedYears,
        identifiesAsFresher:
          parsedYears !== null && parsedYears >= 1
            ? false
            : form.identifiesAsFresher,
        experienceConfirmed: expConfirmed,
        personalConfirmed: true,
      });
      setEditing(false);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save personal details",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDirect = async () => {
    setSaving(true);
    try {
      await savePersonalProfile({ personalConfirmed: true });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to confirm details",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  };

  const hasAnyPersonal = Boolean(
    profile.fullName ||
      profile.email ||
      profile.phone ||
      profile.currentLocation ||
      profile.portfolioUrl ||
      profile.githubUrl ||
      profile.linkedinUrl
  );

  const experienceDisplay = !profile.experienceConfirmed || profile.yearsExperience === null
    ? "Unconfirmed — edit to set"
    : profile.yearsExperience === 0
      ? profile.identifiesAsFresher
        ? "0 yrs · Confirmed fresher"
        : "0 yrs · Non-fresher"
      : `${profile.yearsExperience} yr${profile.yearsExperience === 1 ? "" : "s"} professional experience`;

  return (
    <Card
      className={`p-6 ${
        hasAnyPersonal && !profile.personalConfirmed
          ? "border-dashed border-[var(--status-warning-border)]"
          : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-primary)] pb-4">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-[var(--fg-secondary)]" />
          <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
            Personal information
          </h2>
          {hasAnyPersonal && (
            <Badge tone={profile.personalConfirmed ? "success" : "warning"}>
              {profile.personalConfirmed ? (
                <>
                  <Check className="h-3 w-3" />
                  Confirmed
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3" />
                  AI-extracted · Review
                </>
              )}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasAnyPersonal && !profile.personalConfirmed && !editing && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirmDirect()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-1.5 text-xs font-medium text-[var(--status-success-fg)] hover:opacity-90"
            >
              <Check className="h-3.5 w-3.5" />
              Confirm
            </button>
          )}
          <button
            type="button"
            onClick={() => (editing ? setEditing(false) : startEditing())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
          >
            <Pencil className="h-3 w-3" />
            {editing ? "Cancel" : "Edit"}
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                Full name
              </span>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Your full name"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                Headline / target title
              </span>
              <input
                type="text"
                value={form.headline}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
                placeholder="e.g. Full-Stack Engineer"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                Email
              </span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                Phone
              </span>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+1 555-010-2000"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                Current location
              </span>
              <input
                type="text"
                value={form.currentLocation}
                onChange={(e) =>
                  setForm({ ...form, currentLocation: e.target.value })
                }
                placeholder="City, Country"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                Professional full-time experience (years)
              </span>
              <input
                type="number"
                min={0}
                max={60}
                value={form.yearsExperience}
                onChange={(e) => {
                  const val = e.target.value;
                  const num = val === "" ? null : Number(val);
                  setForm({
                    ...form,
                    yearsExperience: val,
                    identifiesAsFresher:
                      num !== null && num >= 1
                        ? false
                        : form.identifiesAsFresher,
                  });
                }}
                placeholder="0 for fresher, 1+ for experienced"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
              />
            </label>

            {form.yearsExperience.trim() === "0" && (
              <div className="space-y-1.5 sm:col-span-2">
                <span className="block font-medium text-[var(--fg-secondary)]">
                  Fresher status (required for Fresher Hiring Radar visibility)
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, identifiesAsFresher: true })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      form.identifiesAsFresher === true
                        ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                        : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                    }`}
                  >
                    Yes, I identify as a fresher / graduate seeker
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, identifiesAsFresher: false })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      form.identifiesAsFresher === false
                        ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                        : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                    }`}
                  >
                    No (do not show Fresher Hiring Radar)
                  </button>
                </div>
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                Portfolio URL
              </span>
              <input
                type="url"
                value={form.portfolioUrl}
                onChange={(e) =>
                  setForm({ ...form, portfolioUrl: e.target.value })
                }
                placeholder="https://yoursite.dev"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-medium text-[var(--fg-secondary)]">
                GitHub URL
              </span>
              <input
                type="url"
                value={form.githubUrl}
                onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                placeholder="https://github.com/username"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
              />
            </label>
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="block font-medium text-[var(--fg-secondary)]">
                LinkedIn URL
              </span>
              <input
                type="url"
                value={form.linkedinUrl}
                onChange={(e) =>
                  setForm({ ...form, linkedinUrl: e.target.value })
                }
                placeholder="https://linkedin.com/in/username"
                className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="block font-medium text-[var(--fg-secondary)]">
              Summary
            </span>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Concise background summary..."
              className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs leading-relaxed text-[var(--fg-primary)]"
            />
          </label>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save & confirm personal info"}
            </button>
          </div>
        </form>
      ) : !hasAnyPersonal && !profile.experienceConfirmed ? (
        <div className="mt-4 rounded-lg border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] p-5 text-center">
          <p className="text-xs text-[var(--fg-secondary)]">
            No personal details recorded yet. Upload your PDF resume above or
            click Edit to fill in your contact details and experience status.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[var(--fg-primary)]">
              {profile.fullName || "Name not set"}
            </h3>
            {profile.headline && (
              <p className="text-sm text-[var(--fg-secondary)]">
                {profile.headline}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3.5 text-xs sm:grid-cols-2">
            <div>
              <span className="text-[var(--fg-secondary)]">Email: </span>
              <span className="font-mono text-[var(--fg-primary)]">
                {profile.email || "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--fg-secondary)]">Phone: </span>
              <span className="font-mono text-[var(--fg-primary)]">
                {profile.phone || "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--fg-secondary)]">Location: </span>
              <span className="text-[var(--fg-primary)]">
                {profile.currentLocation || "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--fg-secondary)]">Experience: </span>
              <span
                className={
                  profile.experienceConfirmed
                    ? "font-mono text-[var(--fg-primary)]"
                    : "text-[var(--status-warning-fg)]"
                }
              >
                {experienceDisplay}
              </span>
            </div>
            <div className="truncate">
              <span className="text-[var(--fg-secondary)]">Portfolio: </span>
              <span className="font-mono text-[var(--fg-primary)]">
                {profile.portfolioUrl || "—"}
              </span>
            </div>
            <div className="truncate">
              <span className="text-[var(--fg-secondary)]">GitHub: </span>
              <span className="font-mono text-[var(--fg-primary)]">
                {profile.githubUrl || "—"}
              </span>
            </div>
            <div className="truncate sm:col-span-2">
              <span className="text-[var(--fg-secondary)]">LinkedIn: </span>
              <span className="font-mono text-[var(--fg-primary)]">
                {profile.linkedinUrl || "—"}
              </span>
            </div>
          </div>

          {profile.summary && (
            <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
              {profile.summary}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
