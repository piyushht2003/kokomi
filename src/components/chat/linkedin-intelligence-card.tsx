"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  ImagePlus,
  Mail,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useKokomi } from "@/context/kokomi-context";
import { formatCompactUrl } from "@/lib/url-display";
import type {
  ChatAttachment,
  EmailConfidenceLabel,
  LinkedInIntelligenceReport,
  LinkedInVacancyClassification,
} from "@/types/kokomi";

export interface LinkedInChatActionHandlers {
  onSendAction: (payload: {
    message: string;
    action?:
      | "message"
      | "paste_url"
      | "resume_attached"
      | "confirm_onboarding"
      | "find_recruiter"
      | "draft_email"
      | "interview_prep"
      | "track_application";
    url?: string;
    manualDescription?: string;
    screenshotBase64?: string;
    screenshotMimeType?: string;
    screenshotName?: string;
    jobTitle?: string;
    company?: string;
    locationHint?: string;
    posterName?: string;
    posterRole?: string;
    posterLinkedinUrl?: string;
    officialApplyUrl?: string;
    tone?: "concise" | "professional" | "short" | "warm";
    jobId?: string;
  }) => Promise<void>;
  busy: boolean;
}

function classificationTone(status: LinkedInVacancyClassification): BadgeTone {
  if (status === "Verified") return "success";
  if (status === "Excluded due to serious risk") return "danger";
  return "warning";
}

function emailConfidenceTone(label: EmailConfidenceLabel): BadgeTone {
  if (label === "Verified public source") return "success";
  if (label === "Unconfirmed") return "warning";
  return "muted";
}

export function LinkedInManualPromptCard({
  att,
  handlers,
}: {
  att: Extract<ChatAttachment, { type: "linkedin_manual_prompt" }>;
  handlers: LinkedInChatActionHandlers;
}) {
  const { notify } = useKokomi();
  const [title, setTitle] = useState(att.partialTitle || "");
  const [company, setCompany] = useState(att.partialCompany || "");
  const [description, setDescription] = useState("");
  const [posterName, setPosterName] = useState("");
  const [posterLinkedin, setPosterLinkedin] = useState("");
  const [officialApplyUrl, setOfficialApplyUrl] = useState("");
  const [screenshot, setScreenshot] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Upload an image file (.png, .jpg, .webp) for a job screenshot.", "warning");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      notify("Screenshot must be under 3 MB.", "warning");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx > -1) {
        setScreenshot({
          name: file.name,
          mimeType: file.type,
          base64: result.slice(commaIdx + 1),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const canSubmit = description.trim().length >= 20 || Boolean(screenshot);

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[var(--fg-primary)]">
          Manual Job Details &amp; Screenshot Input
        </p>
        <a
          href={att.canonicalUrl || att.submittedUrl}
          target="_blank"
          rel="noreferrer"
          title={att.canonicalUrl || att.submittedUrl}
          className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-soft-fg)] hover:border-[var(--accent-primary)] hover:underline"
        >
          <span className="truncate">
            {formatCompactUrl(att.canonicalUrl || att.submittedUrl)}
          </span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      </div>

      <p className="break-words [overflow-wrap:anywhere] text-xs text-[var(--fg-secondary)]">
        {att.accessNote}
      </p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Job title (e.g. Frontend Developer)"
          className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
        />
        <input
          type="text"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Company name (e.g. Razorpay)"
          className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
        />
        <input
          type="text"
          value={posterName}
          onChange={(e) => setPosterName(e.target.value)}
          placeholder="Job poster / recruiter name (optional)"
          className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
        />
        <input
          type="url"
          value={posterLinkedin}
          onChange={(e) => setPosterLinkedin(e.target.value)}
          placeholder="Poster LinkedIn /in/ URL (optional)"
          className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
        />
      </div>

      <input
        type="url"
        value={officialApplyUrl}
        onChange={(e) => setOfficialApplyUrl(e.target.value)}
        placeholder="Company career / ATS apply URL if linked (optional)"
        className="h-8 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
      />

      <textarea
        rows={4}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Paste the LinkedIn job description here (responsibilities, skills, experience, location)..."
        className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs"
      />

      <input
        ref={screenshotInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => screenshotInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Attach screenshot
          </button>
          {screenshot && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-rail)] bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent-soft-fg)]">
              <span className="max-w-[160px] truncate">{screenshot.name}</span>
              <button
                type="button"
                aria-label="Remove screenshot"
                onClick={() => setScreenshot(null)}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={handlers.busy || !canSubmit}
          onClick={() =>
            void handlers.onSendAction({
              message: `Investigate LinkedIn job (${formatCompactUrl(
                att.canonicalUrl || att.submittedUrl
              )})`,
              action: "paste_url",
              url: att.submittedUrl,
              jobTitle: title.trim() || undefined,
              company: company.trim() || undefined,
              posterName: posterName.trim() || undefined,
              posterLinkedinUrl: posterLinkedin.trim() || undefined,
              officialApplyUrl: officialApplyUrl.trim() || undefined,
              manualDescription: description.trim() || undefined,
              screenshotBase64: screenshot?.base64,
              screenshotMimeType: screenshot?.mimeType,
              screenshotName: screenshot?.name,
            })
          }
          className="rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          Investigate Job &amp; Recruiter
        </button>
      </div>
    </Card>
  );
}

export function LinkedInIntelligenceCard({
  report,
  screenshotPreviewName,
  handlers,
}: {
  report: LinkedInIntelligenceReport;
  screenshotPreviewName?: string;
  handlers: LinkedInChatActionHandlers;
}) {
  const { notify } = useKokomi();
  const [showFullJd, setShowFullJd] = useState(false);
  const [showCheckedSources, setShowCheckedSources] = useState(false);

  const copyValue = async (label: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      notify(`Copied ${label}`, "success");
    } catch {
      notify("Clipboard unavailable", "warning");
    }
  };

  const { overview, companyIntelligence, recruiters, emails, compatibility } =
    report;
  const topRecruiter = recruiters[0] ?? null;
  const primaryEmail = emails[0] ?? null;

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      {/* Header Summary */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-primary)] pb-3.5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words [overflow-wrap:anywhere] text-sm font-semibold tracking-tight text-[var(--fg-primary)] sm:text-base">
              {overview.title}
            </h3>
            <Badge tone={classificationTone(companyIntelligence.vacancyClassification)}>
              {companyIntelligence.vacancyClassification === "Verified" ? (
                <ShieldCheck className="h-3 w-3" />
              ) : companyIntelligence.vacancyClassification ===
                "Excluded due to serious risk" ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <ShieldAlert className="h-3 w-3" />
              )}
              {companyIntelligence.vacancyClassification}
            </Badge>
          </div>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fg-secondary)]">
            <span className="font-medium text-[var(--fg-primary)]">
              {overview.company}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {overview.location} ({overview.workArrangement})
            </span>
            {overview.employmentType && (
              <>
                <span>·</span>
                <span>{overview.employmentType}</span>
              </>
            )}
          </p>
          {screenshotPreviewName && (
            <p className="font-mono text-[10.5px] text-[var(--fg-secondary)]">
              Screenshot included: {screenshotPreviewName}
            </p>
          )}
        </div>

        <Badge
          tone={
            compatibility.eligibilityVerdict === "Eligible"
              ? "success"
              : compatibility.eligibilityVerdict === "Not eligible"
                ? "danger"
                : "warning"
          }
        >
          {compatibility.overallAssessment}
        </Badge>
      </div>

      {/* SECTION A: Job Overview */}
      <section className="space-y-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)]">
          A. Job Overview
        </p>
        {report.vacancySourceUrl && (
          <a href={report.vacancySourceUrl} target="_blank" rel="noreferrer"
            className="inline-flex text-[11px] text-[var(--accent-soft-fg)] hover:underline">
            View corroborating public vacancy
          </a>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <span className="text-[var(--fg-secondary)]">Experience: </span>
            <span className="text-[var(--fg-primary)]">
              {overview.experienceRequirements || "Not specified"}
            </span>
          </div>
          <div>
            <span className="text-[var(--fg-secondary)]">Education / Batch: </span>
            <span className="text-[var(--fg-primary)]">
              {overview.educationRequirements ||
                (overview.graduationBatchEligibility.length
                  ? `${overview.graduationBatchEligibility.join(", ")} batch`
                  : "Not specified")}
            </span>
          </div>
          {overview.salary && (
            <div>
              <span className="text-[var(--fg-secondary)]">Salary: </span>
              <span className="font-mono text-[var(--fg-primary)]">
                {overview.salary}
              </span>
            </div>
          )}
          {(overview.postedDate || overview.applicationDeadline) && (
            <div>
              <span className="text-[var(--fg-secondary)]">Dates: </span>
              <span className="font-mono text-[var(--fg-primary)]">
                {overview.postedDate ? `Posted ${overview.postedDate}` : ""}
                {overview.postedDate && overview.applicationDeadline ? " · " : ""}
                {overview.applicationDeadline
                  ? `Closes ${overview.applicationDeadline}`
                  : ""}
              </span>
            </div>
          )}
        </div>

        {(overview.requiredSkills.length > 0 ||
          overview.preferredSkills.length > 0) && (
          <div className="flex flex-wrap gap-1 pt-1">
            {overview.requiredSkills.map((s) => (
              <Badge key={s} tone="neutral">
                {s}
              </Badge>
            ))}
            {overview.preferredSkills.map((s) => (
              <Badge key={s} tone="muted">
                Pref: {s}
              </Badge>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowFullJd((v) => !v)}
          className="inline-flex items-center gap-1 pt-1 text-[11px] font-medium text-[var(--accent-soft-fg)] hover:underline"
        >
          {showFullJd ? (
            <>
              Hide description &amp; responsibilities
              <ChevronUp className="h-3 w-3" />
            </>
          ) : (
            <>
              Show responsibilities &amp; description
              <ChevronDown className="h-3 w-3" />
            </>
          )}
        </button>

        {showFullJd && (
          <div className="space-y-2 border-t border-[var(--border-primary)] pt-2">
            {overview.responsibilities.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-[11.5px] text-[var(--fg-secondary)]">
                {overview.responsibilities.map((r, i) => (
                  <li key={i} className="break-words [overflow-wrap:anywhere]">
                    {r}
                  </li>
                ))}
              </ul>
            )}
            <p className="whitespace-pre-line break-words [overflow-wrap:anywhere] text-[11.5px] leading-relaxed text-[var(--fg-secondary)]">
              {overview.description}
            </p>
          </div>
        )}
      </section>

      {/* SECTION B: Company Intelligence */}
      <section className="space-y-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-[var(--fg-secondary)]" />
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)]">
              B. Company Intelligence &amp; Verification
            </p>
          </div>
          <Badge
            tone={
              companyIntelligence.reputationStatus === "verified_domain"
                ? "success"
                : companyIntelligence.reputationStatus === "caution"
                  ? "danger"
                  : "warning"
            }
          >
            {companyIntelligence.domainVerified
              ? `Domain: ${companyIntelligence.officialDomain}`
              : "Domain Unverified"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-1.5 text-[11.5px] text-[var(--fg-secondary)] sm:grid-cols-2">
          <div>
            <span className="font-medium text-[var(--fg-primary)]">Website: </span>
            {companyIntelligence.officialWebsite ? (
              <a
                href={companyIntelligence.officialWebsite}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[var(--accent-soft-fg)] hover:underline"
              >
                {formatCompactUrl(companyIntelligence.officialWebsite)}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              "Unavailable"
            )}
          </div>
          <div>
            <span className="font-medium text-[var(--fg-primary)]">Industry: </span>
            <span className="break-words [overflow-wrap:anywhere]">
              {companyIntelligence.industry}
            </span>
          </div>
          <div>
            <span className="font-medium text-[var(--fg-primary)]">HQ: </span>
            <span>{companyIntelligence.headquarters}</span>
          </div>
          <div>
            <span className="font-medium text-[var(--fg-primary)]">Size: </span>
            <span>{companyIntelligence.companySize}</span>
          </div>
        </div>

        <div className="space-y-1 border-t border-[var(--border-primary)] pt-2">
          <p className="text-[11px] font-medium text-[var(--fg-primary)]">
            Vacancy verification checks ({companyIntelligence.vacancyClassification}):
          </p>
          <ul className="space-y-1 text-[11px] text-[var(--fg-secondary)]">
            {companyIntelligence.verificationChecks.map((vc, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <span
                  className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                    vc.status === "passed"
                      ? "bg-[var(--status-success-fg)]"
                      : vc.status === "failed"
                        ? "bg-[var(--status-danger-fg)]"
                        : "bg-[var(--status-warning-fg)]"
                  }`}
                />
                <span className="break-words [overflow-wrap:anywhere]">
                  <strong className="text-[var(--fg-primary)]">{vc.check}:</strong>{" "}
                  {vc.detail}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1 border-t border-[var(--border-primary)] pt-2">
          <p className="text-[11px] font-medium text-[var(--fg-primary)]">
            Public Review &amp; Sentiment Sources
          </p>
          <p className="text-[11px] text-[var(--fg-secondary)]">
            {companyIntelligence.overallSentimentNote}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {companyIntelligence.reviewSources.map((rs, i) => (
              <a
                key={i}
                href={rs.sourceUrl}
                target="_blank"
                rel="noreferrer"
                title={rs.sentimentSummary}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2 py-1 text-[10.5px] font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                <span>
                  {rs.sourceName}
                  {rs.rating ? ` ${rs.rating}` : ` (${rs.accessStatus})`}
                </span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION C: Recruiter Discovery */}
      <section className="space-y-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-[var(--fg-secondary)]" />
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)]">
              C. Recruiter Discovery
            </p>
          </div>
          <Badge tone={recruiters.length > 0 ? "success" : "muted"} mono>
            {recruiters.length > 0
              ? `${recruiters.length} relevant`
              : "None publicly exposed"}
          </Badge>
        </div>

        <p className="break-words [overflow-wrap:anywhere] text-[11.5px] text-[var(--fg-secondary)]">
          {report.recruiterDiscoveryNote}
        </p>

        {recruiters.length > 0 && (
          <div className="space-y-2">
            {recruiters.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[var(--fg-primary)]">
                      {rec.name}
                    </span>
                    <Badge tone="neutral">{rec.relevanceLabel}</Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">
                    {rec.designation} · {rec.company}
                  </p>
                  <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-[10.5px] text-[var(--fg-secondary)]">
                    {rec.associationWithVacancy}
                  </p>
                </div>
                {rec.linkedinProfileUrl && (
                  <a
                    href={rec.linkedinProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-soft-fg)] hover:border-[var(--accent-primary)]"
                  >
                    View profile
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowCheckedSources((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
        >
          {showCheckedSources ? "Hide checked sources" : "Show checked sources"}
          {showCheckedSources ? (
            <ChevronUp className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
        </button>

        {showCheckedSources && (
          <ul className="space-y-1 border-t border-[var(--border-primary)] pt-2 text-[11px] text-[var(--fg-secondary)]">
            {report.recruiterCheckedSources.map((s, i) => (
              <li key={i} className="break-words [overflow-wrap:anywhere]">
                <strong className="text-[var(--fg-primary)]">{s.label}</strong> ({s.status}):{" "}
                {s.note}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* SECTION D: Email Discovery */}
      <section className="space-y-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 text-[var(--fg-secondary)]" />
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)]">
              D. Email Discovery &amp; Validation
            </p>
          </div>
          <Badge
            tone={emailConfidenceTone(
              primaryEmail?.confidenceLabel ?? "Unavailable"
            )}
          >
            {primaryEmail?.confidenceLabel ?? "Unavailable"}
          </Badge>
        </div>

        <p className="break-words [overflow-wrap:anywhere] text-[11.5px] text-[var(--fg-secondary)]">
          {report.emailDiscoveryNote}
        </p>

        {emails.length > 0 && (
          <div className="space-y-2">
            {emails.map((e) => (
              <div
                key={e.email}
                className="space-y-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="break-all font-mono font-semibold text-[var(--fg-primary)]">
                      {e.email}
                    </span>
                    <span className="ml-2 text-[11px] text-[var(--fg-secondary)]">
                      ({e.recruiterName})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={emailConfidenceTone(e.confidenceLabel)}>
                      {e.confidenceLabel}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => void copyValue("recruiter email", e.email)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2 py-0.5 text-[11px] font-medium hover:border-[var(--border-strong)]"
                    >
                      <Copy className="h-3 w-3" />
                      Copy
                    </button>
                  </div>
                </div>
                <p className="break-words [overflow-wrap:anywhere] text-[10.5px] text-[var(--fg-secondary)]">
                  {e.mailboxVerificationNote}{" "}
                  {e.sourceUrl && (
                    <a
                      href={e.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--accent-soft-fg)] hover:underline"
                    >
                      [Source: {formatCompactUrl(e.sourceUrl)}]
                    </a>
                  )}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION E: Candidate Compatibility */}
      <section className="space-y-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--fg-secondary)]" />
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)]">
              E. Candidate Compatibility
            </p>
          </div>
          <Badge
            tone={
              compatibility.eligibilityVerdict === "Eligible"
                ? "success"
                : compatibility.eligibilityVerdict === "Not eligible"
                  ? "danger"
                  : "warning"
            }
          >
            {compatibility.eligibilityVerdict}
          </Badge>
        </div>

        <p className="break-words [overflow-wrap:anywhere] text-[11.5px] font-medium text-[var(--fg-primary)]">
          {compatibility.primaryReason}
        </p>

        <div className="space-y-1 text-[11px] text-[var(--fg-secondary)]">
          <p>
            <strong className="text-[var(--fg-primary)]">Experience fit:</strong>{" "}
            {compatibility.experienceCompatibility}
          </p>
          <p>
            <strong className="text-[var(--fg-primary)]">Education fit:</strong>{" "}
            {compatibility.educationCompatibility}
          </p>
          <p>
            <strong className="text-[var(--fg-primary)]">Location fit:</strong>{" "}
            {compatibility.locationCompatibility}
          </p>
        </div>

        {(compatibility.matchedSkills.length > 0 ||
          compatibility.missingSkills.length > 0) && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {compatibility.matchedSkills.map((s) => (
              <Badge key={s} tone="success">
                <Check className="h-3 w-3" />
                {s}
              </Badge>
            ))}
            {compatibility.missingSkills.map((s) => (
              <Badge key={s} tone="warning">
                Missing: {s}
              </Badge>
            ))}
          </div>
        )}

        {compatibility.recommendations.length > 0 && (
          <ul className="list-disc space-y-0.5 border-t border-[var(--border-primary)] pt-2 pl-4 text-[11px] text-[var(--fg-secondary)]">
            {compatibility.recommendations.map((rec, i) => (
              <li key={i}>{rec}</li>
            ))}
          </ul>
        )}
      </section>

      {/* SECTION F: Contextual Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-primary)] pt-3">
        <button
          type="button"
          disabled={handlers.busy}
          onClick={() =>
            void handlers.onSendAction({
              message: `Generate a personalized recruiter email for ${overview.title} at ${overview.company}`,
              action: "draft_email",
              jobId: report.jobId,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          <Mail className="h-3.5 w-3.5" />
          Generate recruiter email
        </button>

        <a
          href={report.canonicalLinkedinUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
        >
          Open LinkedIn job
          <ExternalLink className="h-3 w-3" />
        </a>

        {overview.officialApplicationUrl && (
          <a
            href={overview.officialApplicationUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
          >
            Open official application
            <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {topRecruiter?.linkedinProfileUrl && (
          <a
            href={topRecruiter.linkedinProfileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
          >
            View recruiter profile
            <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {primaryEmail?.email && (
          <button
            type="button"
            onClick={() => void copyValue("recruiter email", primaryEmail.email)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
          >
            <Copy className="h-3 w-3" />
            Copy recruiter email
          </button>
        )}

        <button
          type="button"
          disabled={handlers.busy}
          onClick={() =>
            void handlers.onSendAction({
              message: `Track ${overview.title} at ${overview.company}`,
              action: "track_application",
              jobId: report.jobId,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
        >
          <BookmarkCheck className="h-3.5 w-3.5" />
          Track job
        </button>
      </div>
    </Card>
  );
}
