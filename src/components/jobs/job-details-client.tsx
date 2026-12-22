"use client";

import React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Building2,
  Check,
  ExternalLink,
  Layers,
  Mail,
  MapPin,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MatchPill } from "@/components/ui/match-pill";
import { EmptyState } from "@/components/ui/empty-state";
import { useKokomi } from "@/context/kokomi-context";
import { analyzeJobMatch } from "@/lib/matching";

export function JobDetailsClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    jobs,
    recruiters,
    profile,
    savedJobIds,
    applications,
    toggleSaveJob,
    addApplication,
    addSkill,
    createOrOpenDraft,
  } = useKokomi();

  const job = jobs.find((j) => j.id === params.id);

  if (!job) {
    return (
      <EmptyState
        icon={Building2}
        title="Job listing not found"
        description="This opportunity may have been removed or the URL is invalid."
        actionLabel="Back to Discover Jobs"
        actionHref="/discover"
      />
    );
  }

  const recruiter = recruiters.find((r) => r.id === job.recruiterId);
  const analysis = analyzeJobMatch(job, profile);
  const isSaved = savedJobIds.includes(job.id);
  const existingApp = applications.find((a) => a.jobId === job.id);

  const handleGenerateEmail = () => {
    const draftId = createOrOpenDraft(job.id, recruiter?.id);
    if (draftId) router.push(`/outreach?draft=${draftId}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-secondary)] transition-colors hover:text-[var(--fg-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Discover Jobs
        </Link>
      </div>

      {/* Role Header */}
      <Card className="p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-primary)] bg-[var(--bg-muted)] font-mono text-sm font-semibold text-[var(--fg-primary)]">
              {job.companyInitials}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-[var(--fg-primary)] sm:text-2xl">
                  {job.title}
                </h1>
                <MatchPill
                  score={analysis.score}
                  hasProfileSkills={analysis.hasProfileSkills}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--fg-secondary)]">
                <span className="font-medium text-[var(--fg-primary)]">
                  {job.company}
                </span>
                <span aria-hidden="true">·</span>
                <span>{job.companyStage}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {job.location} ({job.workMode})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <Badge tone="muted" mono>
                  {job.source}
                </Badge>
                <Badge tone="neutral">{job.employmentType}</Badge>
                <Badge tone="neutral" mono>
                  {job.salaryRange}
                </Badge>
                <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                  Posted {job.postedAt}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleSaveJob(job.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isSaved
                  ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={isSaved ? "currentColor" : "none"}
              />
              {isSaved ? "Saved" : "Save job"}
            </button>

            {existingApp ? (
              <Link
                href="/applications"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-muted)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)]"
              >
                <Layers className="h-3.5 w-3.5" />
                In pipeline: {existingApp.status}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => addApplication(job.id, "Applied")}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                <Layers className="h-3.5 w-3.5" />
                Mark as Applied
              </button>
            )}

            <button
              type="button"
              onClick={handleGenerateEmail}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-90"
            >
              <Mail className="h-3.5 w-3.5" />
              Generate personalized email
            </button>
          </div>
        </div>
      </Card>

      {/* Main Content + Contact Sidebar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          {/* Explainable Match Analysis */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                Match analysis
              </h2>
              <span className="font-mono text-xs text-[var(--fg-secondary)]">
                Computed from {profile.skills.length} profile skills
              </span>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-[var(--fg-secondary)]">
              {analysis.explanation}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4">
                <p className="text-xs font-semibold text-[var(--fg-primary)]">
                  Skills you have
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    ...analysis.matchedRequired,
                    ...analysis.matchedPreferred,
                  ].map((skill) => {
                    const isUnconfirmed =
                      analysis.unconfirmedMatched.includes(skill);
                    return (
                      <Badge
                        key={skill}
                        tone={isUnconfirmed ? "warning" : "success"}
                      >
                        <Check className="h-3 w-3" />
                        {skill}
                        {isUnconfirmed ? " (AI)" : ""}
                      </Badge>
                    );
                  })}
                </div>
                {analysis.unconfirmedMatched.length > 0 && (
                  <p className="mt-2.5 text-[11px] text-[var(--status-warning-fg)]">
                    Items marked (AI) come from unconfirmed resume extraction.{" "}
                    <Link href="/resume" className="underline">
                      Confirm in Resume
                    </Link>
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4">
                <p className="text-xs font-semibold text-[var(--fg-primary)]">
                  Missing or unlisted skills
                </p>
                {analysis.missingRequired.length === 0 &&
                analysis.missingPreferred.length === 0 ? (
                  <p className="mt-3 text-xs text-[var(--status-success-fg)]">
                    No skill gaps detected for this role.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {analysis.missingRequired.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={() =>
                          void addSkill({
                            name: skill,
                            category: "other",
                            confirmed: true,
                          })
                        }
                        title="Add to your confirmed profile if you have this skill"
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--status-warning-fg)] transition-opacity hover:opacity-85"
                      >
                        <AlertCircle className="h-3 w-3" />
                        {skill}
                        <Plus className="h-3 w-3 opacity-70" />
                      </button>
                    ))}
                    {analysis.missingPreferred.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={() =>
                          void addSkill({
                            name: skill,
                            category: "other",
                            confirmed: true,
                          })
                        }
                        title="Preferred skill — click to add to your profile"
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                      >
                        {skill} (preferred)
                        <Plus className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}
                {(analysis.missingRequired.length > 0 ||
                  analysis.missingPreferred.length > 0) && (
                  <p className="mt-2.5 text-[11px] text-[var(--fg-secondary)]">
                    Click a missing skill if you already know it to update your
                    profile and match score.
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Full Job Description */}
          <Card className="space-y-6 p-6">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                About the role
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                {job.description.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--border-primary)] pt-5">
              <h3 className="text-sm font-semibold text-[var(--fg-primary)]">
                Key responsibilities
              </h3>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--fg-secondary)]">
                {job.responsibilities.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--fg-secondary)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[var(--border-primary)] pt-5">
              <h3 className="text-sm font-semibold text-[var(--fg-primary)]">
                About {job.company}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--fg-secondary)]">
                {job.companySummary}
              </p>
              <div className="mt-3">
                <a
                  href={job.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-primary)] hover:underline"
                >
                  View original posting ({job.source})
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </Card>
        </div>

        {/* Recruiter Contact & Quick Actions */}
        <aside className="min-w-0 space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
                Recruiter & hiring contact
              </h2>
              {recruiter && (
                <Badge
                  tone={
                    recruiter.verificationStatus === "verified_public"
                      ? "success"
                      : "warning"
                  }
                >
                  <ShieldCheck className="h-3 w-3" />
                  {recruiter.verificationStatus === "verified_public"
                    ? "Verified public"
                    : "Needs review"}
                </Badge>
              )}
            </div>

            {recruiter ? (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--fg-primary)]">
                    {recruiter.name}
                  </p>
                  <p className="text-xs text-[var(--fg-secondary)]">
                    {recruiter.role} · {recruiter.company}
                  </p>
                </div>

                <div className="space-y-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--fg-secondary)]">Email</span>
                    <span className="font-mono text-[var(--fg-primary)]">
                      {recruiter.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--fg-secondary)]">Source</span>
                    <span className="text-[var(--fg-primary)]">
                      {recruiter.source}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--fg-secondary)]">Checked</span>
                    <span className="font-mono text-[var(--fg-secondary)]">
                      {recruiter.lastVerified}
                    </span>
                  </div>
                </div>

                {recruiter.notes && (
                  <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {recruiter.notes}
                  </p>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateEmail}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2.5 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-90"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Draft email to {recruiter.name.split(" ")[0]}
                  </button>
                  <a
                    href={recruiter.profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-4 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                  >
                    Public profile
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[var(--fg-secondary)]">
                No public hiring contact linked yet.
              </p>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-sm font-semibold tracking-tight text-[var(--fg-primary)]">
              Requirement checklist
            </h2>
            <div className="mt-3 space-y-2.5 text-xs">
              <div>
                <p className="font-medium text-[var(--fg-secondary)]">
                  Required
                </p>
                <p className="mt-1 text-[var(--fg-primary)]">
                  {job.requiredSkills.join(" · ")}
                </p>
              </div>
              <div className="border-t border-[var(--border-primary)] pt-2.5">
                <p className="font-medium text-[var(--fg-secondary)]">
                  Preferred
                </p>
                <p className="mt-1 text-[var(--fg-primary)]">
                  {job.preferredSkills.join(" · ")}
                </p>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
