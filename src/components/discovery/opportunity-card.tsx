"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  CalendarClock,
  Check,
  ChevronRight,
  ExternalLink,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { MatchPill } from "@/components/ui/match-pill";
import { useKokomi } from "@/context/kokomi-context";
import type {
  DiscoveredOpportunity,
  DiscoveryPlatform,
  EligibilityVerdict,
  JobLegitimacyStatus,
} from "@/types/kokomi";

export const PLATFORM_LABELS: Record<DiscoveryPlatform, string> = {
  x: "X (Twitter)",
  linkedin: "LinkedIn",
  reddit: "Reddit",
  hackernews: "Hacker News",
  company_career: "Company Career",
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  amazon_jobs: "Amazon Jobs",
  remotive: "Remotive",
  arbeitnow: "Arbeitnow",
  manual: "Submitted URL",
};

function verificationBadge(status: JobLegitimacyStatus): {
  tone: BadgeTone;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (status) {
    case "VERIFIED":
      return { tone: "success", label: "Verified", Icon: ShieldCheck };
    case "SUSPICIOUS":
      return { tone: "danger", label: "Suspicious", Icon: AlertTriangle };
    default:
      return {
        tone: "warning",
        label: "Needs verification",
        Icon: ShieldAlert,
      };
  }
}

function eligibilityTone(verdict: EligibilityVerdict): BadgeTone {
  switch (verdict) {
    case "Eligible":
      return "success";
    case "Potentially eligible":
      return "warning";
    case "Not eligible":
      return "danger";
    default:
      return "muted";
  }
}

interface OpportunityCardProps {
  opportunity: DiscoveredOpportunity;
  compact?: boolean;
  variant?: "card" | "split";
  selected?: boolean;
  onSelect?: (opportunity: DiscoveredOpportunity) => void;
}

export function OpportunityCard({
  opportunity,
  compact = false,
  variant = "card",
  selected = false,
  onSelect,
}: OpportunityCardProps) {
  const { toggleSaveDiscoveredJob, profile } = useKokomi();
  const ver = verificationBadge(opportunity.verificationStatus);
  const VerIcon = ver.Icon;
  const hasConfirmedSkills = profile.skills.some((s) => s.confirmed);

  const initials =
    opportunity.company
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "KO";

  const postedDate = opportunity.postedAt
    ? opportunity.postedAt.slice(0, 10)
    : opportunity.discoveredAt.slice(0, 10);

  if (variant === "split") {
    return (
      <article
        onClick={() => onSelect?.(opportunity)}
        className={`group min-w-0 cursor-pointer rounded-xl border p-4 transition-all duration-150 ${
          selected
            ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/35 shadow-[0_2px_10px_rgba(232,117,145,0.12)] ring-1 ring-[var(--accent-primary)]/25"
            : "border-[var(--border-primary)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-secondary)]"
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-[11px] font-semibold ${
                selected
                  ? "border-[var(--border-rail)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-muted)] text-[var(--fg-primary)]"
              }`}
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect?.(opportunity);
                }}
                aria-pressed={selected}
                className="line-clamp-2 text-left text-[13.5px] font-semibold leading-snug tracking-tight text-[var(--fg-primary)] group-hover:text-[var(--accent-soft-fg)] focus:outline-none"
              >
                {opportunity.title}
              </button>
              <p className="mt-0.5 truncate text-xs text-[var(--fg-secondary)]">
                <span className="font-medium text-[var(--fg-primary)]">
                  {opportunity.company}
                </span>
                {" · "}
                {opportunity.location || "Unspecified"}
                {opportunity.workArrangement !== "Unspecified"
                  ? ` (${opportunity.workArrangement})`
                  : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void toggleSaveDiscoveredJob(opportunity.id);
            }}
            aria-label={
              opportunity.isSaved
                ? `Unsave ${opportunity.title}`
                : `Save ${opportunity.title}`
            }
            aria-pressed={opportunity.isSaved}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              opportunity.isSaved
                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-fg)]"
                : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]"
            }`}
          >
            <Bookmark
              className="h-3 w-3"
              fill={opportunity.isSaved ? "currentColor" : "none"}
            />
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <MatchPill
            score={opportunity.relevanceScore}
            hasProfileSkills={hasConfirmedSkills}
            compact
          />
          <Badge tone={ver.tone}>
            <VerIcon className="h-3 w-3" />
            {ver.label}
          </Badge>
          <Badge
            tone={
              opportunity.indiaCompatibility === "india_location" ||
              opportunity.indiaCompatibility === "remote_india_explicit"
                ? "success"
                : "muted"
            }
          >
            {opportunity.indiaCompatibility === "india_location"
              ? "India"
              : opportunity.indiaCompatibility === "remote_india_explicit"
                ? "Remote · India"
                : "Outside India"}
          </Badge>
          <Badge tone={eligibilityTone(opportunity.eligibility.verdict)}>
            {opportunity.eligibility.verdict}
          </Badge>
        </div>

        {opportunity.matchedSkills.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1">
            {opportunity.matchedSkills.slice(0, 3).map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-primary)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--fg-primary)]"
              >
                <Check className="h-2.5 w-2.5 text-[var(--status-success-fg)]" />
                {skill}
              </span>
            ))}
            {opportunity.matchedSkills.length > 3 && (
              <span className="font-mono text-[10.5px] text-[var(--fg-secondary)]">
                +{opportunity.matchedSkills.length - 3}
              </span>
            )}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-primary)] pt-2 text-[11px] text-[var(--fg-secondary)]">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 font-mono">
            <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10.5px] text-[var(--fg-primary)]">
              {PLATFORM_LABELS[opportunity.originalPlatform] ||
                opportunity.originalPlatform}
            </span>
            <span>·</span>
            <span className="tabular-nums">{postedDate}</span>
            {(opportunity.expiresAt || opportunity.salary) && (
              <>
                <span>·</span>
                <span className="truncate text-[var(--fg-primary)]">
                  {opportunity.expiresAt
                    ? `Due ${opportunity.expiresAt.slice(0, 10)}`
                    : opportunity.salary}
                </span>
              </>
            )}
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-0.5 font-medium ${
              selected
                ? "text-[var(--accent-soft-fg)]"
                : "text-[var(--fg-secondary)] group-hover:text-[var(--fg-primary)]"
            }`}
          >
            Details
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </article>
    );
  }

  return (
    <Card interactive className="flex flex-col justify-between p-5">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-muted)] font-mono text-xs font-semibold text-[var(--fg-primary)]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/discover/opportunities/${opportunity.id}`}
                  className="break-words [overflow-wrap:anywhere] text-[15px] font-semibold leading-snug tracking-tight text-[var(--fg-primary)] hover:underline"
                >
                  {opportunity.title}
                </Link>
                {!opportunity.isActive && (
                  <Badge tone="danger" mono>
                    Closed
                  </Badge>
                )}
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--fg-secondary)]">
                <span className="font-medium text-[var(--fg-primary)]">
                  {opportunity.company}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {opportunity.location || "Unspecified"}
                </span>
                {opportunity.workArrangement !== "Unspecified" && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{opportunity.workArrangement}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <MatchPill
              score={opportunity.relevanceScore}
              hasProfileSkills={hasConfirmedSkills}
            />
            <button
              type="button"
              onClick={() => void toggleSaveDiscoveredJob(opportunity.id)}
              aria-label={
                opportunity.isSaved
                  ? `Unsave ${opportunity.title}`
                  : `Save ${opportunity.title}`
              }
              aria-pressed={opportunity.isSaved}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                opportunity.isSaved
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-fg)]"
                  : "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={opportunity.isSaved ? "currentColor" : "none"}
              />
            </button>
          </div>
        </div>

        {/* Status Badges Row */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge tone={ver.tone}>
            <VerIcon className="h-3 w-3" />
            Vacancy: {ver.label}
          </Badge>
          {opportunity.companyTrust && (
            <Badge
              tone={
                opportunity.companyTrust.reputationStatus === "verified_domain"
                  ? "neutral"
                  : opportunity.companyTrust.reputationStatus === "caution"
                    ? "danger"
                    : "muted"
              }
            >
              Company:{" "}
              {opportunity.companyTrust.reputationStatus === "verified_domain"
                ? `Domain ${opportunity.companyTrust.officialDomain || "verified"}`
                : opportunity.companyTrust.reputationStatus === "caution"
                  ? "Caution"
                  : "Unverified"}
            </Badge>
          )}
          <Badge
            tone={
              opportunity.indiaCompatibility === "india_location" ||
              opportunity.indiaCompatibility === "remote_india_explicit"
                ? "success"
                : "muted"
            }
          >
            {opportunity.indiaCompatibility === "india_location"
              ? "India Role"
              : opportunity.indiaCompatibility === "remote_india_explicit"
                ? "Remote · India Eligible"
                : "Outside India"}
          </Badge>
          <Badge tone={eligibilityTone(opportunity.eligibility.verdict)}>
            {opportunity.eligibility.verdict}
          </Badge>
          {opportunity.isFresherDrive && (
            <Badge tone="neutral" mono>
              {opportunity.fresherCampaignName || "Fresher Drive"}
            </Badge>
          )}
          {opportunity.eligibleBatches.length > 0 && (
            <Badge tone="muted" mono>
              Batch: {opportunity.eligibleBatches.join(", ")}
            </Badge>
          )}
        </div>

        {!opportunity.qualificationPassed &&
          opportunity.exclusionReasons.length > 0 && (
            <div className="mt-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-muted)] px-3 py-2 text-xs text-[var(--fg-secondary)]">
              <span className="font-semibold text-[var(--fg-primary)]">
                Excluded from strict feed:{" "}
              </span>
              {opportunity.exclusionReasons[0]}
            </div>
          )}

        {opportunity.verificationStatus === "SUSPICIOUS" &&
          opportunity.fraudSignals.length > 0 && (
            <div className="mt-3 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-fg)]">
              <span className="font-semibold">Verification warning: </span>
              {opportunity.fraudSignals.join("; ")}
            </div>
          )}

        {!compact && opportunity.description && (
          <p className="mt-3 line-clamp-2 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[var(--fg-secondary)]">
            {opportunity.description}
          </p>
        )}

        {!compact && opportunity.eligibility.reasons[0] && (
          <div className="mt-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--fg-secondary)]">
            <span className="font-medium text-[var(--fg-primary)]">
              Eligibility:{" "}
            </span>
            {opportunity.eligibility.reasons[0]}
          </div>
        )}

        {(opportunity.matchedSkills.length > 0 ||
          opportunity.missingSkills.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {opportunity.matchedSkills.slice(0, 4).map((skill) => (
              <Badge key={skill} tone="neutral">
                <Check className="h-3 w-3 text-[var(--status-success-fg)]" />
                {skill}
              </Badge>
            ))}
            {opportunity.missingSkills.slice(0, 2).map((skill) => (
              <Badge key={skill} tone="warning">
                Missing: {skill}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Footer with Original Source & Official Application Links */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-primary)] pt-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-secondary)]">
          <span className="rounded border border-[var(--border-primary)] bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fg-primary)]">
            {PLATFORM_LABELS[opportunity.originalPlatform] ||
              opportunity.originalPlatform}
          </span>
          {opportunity.sourceReferences.length > 1 && (
            <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
              +{opportunity.sourceReferences.length - 1} merged
            </span>
          )}
          {opportunity.authorHandle && (
            <span className="font-mono text-[11px]">
              {opportunity.authorHandle}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums">
            {postedDate}
          </span>
          {opportunity.salary && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] text-[var(--fg-primary)]">
                {opportunity.salary}
              </span>
            </>
          )}
          {(opportunity.registrationWindow || opportunity.expiresAt) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--status-warning-fg)]">
                <CalendarClock className="h-3 w-3" />
                {opportunity.expiresAt
                  ? `Closes ${opportunity.expiresAt.slice(0, 10)}`
                  : opportunity.registrationWindow}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <a
            href={opportunity.originalAnnouncementUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:underline"
          >
            Source
            <ExternalLink className="h-3 w-3" />
          </a>
          {opportunity.officialApplicationUrl &&
            opportunity.officialApplicationUrl !==
              opportunity.originalAnnouncementUrl && (
              <a
                href={opportunity.officialApplicationUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[var(--fg-primary)] hover:underline"
              >
                Apply
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          <Link
            href={`/discover/opportunities/${opportunity.id}`}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
          >
            Prepare &amp; Apply
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
