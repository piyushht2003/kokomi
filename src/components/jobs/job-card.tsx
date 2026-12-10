"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  MapPin,
  AlertCircle,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MatchPill } from "@/components/ui/match-pill";
import { useKokomi } from "@/context/kokomi-context";
import { analyzeJobMatch } from "@/lib/matching";
import type { JobListing } from "@/types/kokomi";

interface JobCardProps {
  job: JobListing;
  compact?: boolean;
}

export function JobCard({ job, compact = false }: JobCardProps) {
  const { profile, savedJobIds, applications, toggleSaveJob } = useKokomi();
  const isSaved = savedJobIds.includes(job.id);
  const application = applications.find((a) => a.jobId === job.id);
  const analysis = analyzeJobMatch(job, profile);

  return (
    <Card interactive className="group flex flex-col justify-between p-5">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-muted)] font-mono text-xs font-semibold text-[var(--fg-primary)]">
              {job.companyInitials}
            </div>
            <div className="min-w-0">
              <Link
                href={`/jobs/${job.id}`}
                className="block text-[15px] font-semibold leading-snug tracking-tight text-[var(--fg-primary)] transition-colors hover:underline"
              >
                {job.title}
              </Link>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--fg-secondary)]">
                <span className="font-medium text-[var(--fg-primary)]">
                  {job.company}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {job.location}
                </span>
                <span aria-hidden="true">·</span>
                <span>{job.workMode}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <MatchPill
              score={analysis.score}
              hasProfileSkills={analysis.hasProfileSkills}
            />
            <button
              type="button"
              onClick={() => toggleSaveJob(job.id)}
              aria-label={isSaved ? `Unsave ${job.title}` : `Save ${job.title}`}
              aria-pressed={isSaved}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                isSaved
                  ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={isSaved ? "currentColor" : "none"}
              />
            </button>
          </div>
        </div>

        <p className="mt-3.5 text-sm leading-relaxed text-[var(--fg-secondary)]">
          {job.summary}
        </p>

        {!compact && (
          <div className="mt-3.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
            <span className="font-medium text-[var(--fg-primary)]">
              Why it matches:
            </span>{" "}
            {analysis.explanation}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {analysis.matchedRequired.slice(0, compact ? 3 : 5).map((skill) => (
            <Badge key={skill} tone="neutral">
              <Check
                className="h-3 w-3 text-[var(--status-success-fg)]"
                strokeWidth={2.25}
              />
              {skill}
            </Badge>
          ))}
          {analysis.missingRequired.map((skill) => (
            <Badge key={skill} tone="warning">
              <AlertCircle className="h-3 w-3" strokeWidth={2} />
              Missing: {skill}
            </Badge>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-primary)] pt-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-secondary)]">
          <span className="rounded border border-[var(--border-primary)] bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fg-primary)]">
            {job.source}
          </span>
          <span>{job.employmentType}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-[var(--fg-primary)]">
            {job.salaryRange}
          </span>
          {application && (
            <>
              <span aria-hidden="true">·</span>
              <Badge
                tone={
                  application.status === "Offer"
                    ? "success"
                    : application.status === "Rejected"
                      ? "danger"
                      : "muted"
                }
              >
                {application.status}
              </Badge>
            </>
          )}
        </div>

        <Link
          href={`/jobs/${job.id}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-primary)] transition-opacity hover:opacity-75"
        >
          View details
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Card>
  );
}
