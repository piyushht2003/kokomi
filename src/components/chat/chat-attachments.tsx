"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  LinkedInIntelligenceCard,
  LinkedInManualPromptCard,
  type LinkedInChatActionHandlers,
} from "@/components/chat/linkedin-intelligence-card";
import { MatchPill } from "@/components/ui/match-pill";
import { useKokomi } from "@/context/kokomi-context";
import { formatCompactUrl } from "@/lib/url-display";
import type {
  ChatAttachment,
  DiscoveredOpportunity,
  ExperienceLevelPreference,
  RecruiterLookupResult,
  WorkMode,
} from "@/types/kokomi";

export type ChatAttachmentHandlers = LinkedInChatActionHandlers;

function RecruiterSection({ lookup }: { lookup: RecruiterLookupResult }) {
  const { notify } = useKokomi();

  const copyText = async (label: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      notify(`Copied ${label}`, "success");
    } catch {
      notify("Clipboard unavailable", "warning");
    }
  };

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-[var(--fg-secondary)]" />
          <p className="text-xs font-semibold text-[var(--fg-primary)]">
            Public recruiter lookup · {lookup.company}
          </p>
        </div>
        <Badge tone={lookup.findings.length > 0 ? "success" : "muted"} mono>
          {lookup.findings.length > 0
            ? `${lookup.findings.length} evidenced`
            : "None disclosed"}
        </Badge>
      </div>

      <p className="break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[var(--fg-secondary)]">
        {lookup.summaryNote}
      </p>

      {lookup.findings.length > 0 && (
        <div className="space-y-2">
          {lookup.findings.map((f, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[var(--fg-primary)]">
                    {f.name}
                  </span>
                  <span className="ml-2 text-[11px] text-[var(--fg-secondary)]">
                    {f.role}
                  </span>
                </div>
                <Badge
                  tone={f.confidence === "high" ? "success" : "warning"}
                  mono
                >
                  {f.confidence === "high"
                    ? "Verified Domain Email"
                    : "Medium Confidence"}
                </Badge>
              </div>
              {f.email && (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 break-all font-mono text-[var(--fg-primary)]">
                    {f.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText("recruiter email", f.email)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2 py-0.5 text-[11px] font-medium hover:border-[var(--border-strong)]"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                </div>
              )}
              <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
                {f.notes}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px]">
                <a
                  href={f.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  title={f.sourceUrl}
                  className="inline-flex items-center gap-1 font-medium text-[var(--fg-primary)] hover:underline"
                >
                  Source: {f.sourceLabel || formatCompactUrl(f.sourceUrl)}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {f.profileUrl && f.profileUrl !== f.sourceUrl && (
                  <a
                    href={f.profileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:underline"
                  >
                    Profile
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ChatJobCard({
  opp,
  index,
  handlers,
}: {
  opp: DiscoveredOpportunity;
  index?: number;
  handlers: ChatAttachmentHandlers;
}) {
  const { profile } = useKokomi();
  const hasConfirmed = profile.skills.some((s) => s.confirmed);

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {index !== undefined && (
              <span className="rounded border border-[var(--border-primary)] bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--fg-primary)]">
                #{index + 1}
              </span>
            )}
            <Link
              href={`/discover/opportunities/${opp.id}`}
              className="break-words [overflow-wrap:anywhere] text-sm font-semibold tracking-tight text-[var(--fg-primary)] hover:underline"
            >
              {opp.title}
            </Link>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fg-secondary)]">
            <span className="font-medium text-[var(--fg-primary)]">
              {opp.company}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {opp.location || "Unspecified"}
            </span>
            {opp.workArrangement !== "Unspecified" && (
              <>
                <span>·</span>
                <span>{opp.workArrangement}</span>
              </>
            )}
          </p>
        </div>
        <MatchPill
          score={opp.relevanceScore}
          hasProfileSkills={hasConfirmed}
        />
      </div>

      {/* Verification, Company Trust & Eligibility Badges */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge
          tone={
            opp.verificationStatus === "VERIFIED"
              ? "success"
              : opp.verificationStatus === "SUSPICIOUS"
                ? "danger"
                : "warning"
          }
        >
          {opp.verificationStatus === "VERIFIED" ? (
            <ShieldCheck className="h-3 w-3" />
          ) : opp.verificationStatus === "SUSPICIOUS" ? (
            <AlertTriangle className="h-3 w-3" />
          ) : (
            <ShieldAlert className="h-3 w-3" />
          )}
          Vacancy: {opp.verificationStatus}
        </Badge>
        {opp.companyTrust && (
          <Badge
            tone={
              opp.companyTrust.reputationStatus === "verified_domain"
                ? "neutral"
                : opp.companyTrust.reputationStatus === "caution"
                  ? "danger"
                  : "muted"
            }
          >
            <Building2 className="h-3 w-3" />
            Company:{" "}
            {opp.companyTrust.reputationStatus === "verified_domain"
              ? opp.companyTrust.officialDomain || "Verified domain"
              : opp.companyTrust.reputationStatus}
          </Badge>
        )}
        <Badge
          tone={
            opp.eligibility.verdict === "Eligible"
              ? "success"
              : opp.eligibility.verdict === "Not eligible"
                ? "danger"
                : "warning"
          }
        >
          {opp.eligibility.verdict}
        </Badge>
      </div>

      {/* Why it matches & Skills */}
      {opp.relevanceReasons.length > 0 && (
        <p className="break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[var(--fg-secondary)]">
          <span className="font-medium text-[var(--fg-primary)]">Fit: </span>
          {opp.relevanceReasons.join(" ")}
        </p>
      )}

      {(opp.matchedSkills.length > 0 || opp.missingSkills.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {opp.matchedSkills.slice(0, 5).map((s) => (
            <Badge key={s} tone="success">
              <Check className="h-3 w-3" />
              {s}
            </Badge>
          ))}
          {opp.missingSkills.slice(0, 3).map((s) => (
            <Badge key={s} tone="warning">
              Missing: {s}
            </Badge>
          ))}
        </div>
      )}

      {/* Eligibility & Metadata strip */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--fg-secondary)]">
        <span>Source: {opp.originalPlatform}</span>
        {opp.salary && (
          <span className="text-[var(--fg-primary)]">· Salary: {opp.salary}</span>
        )}
        {(opp.expiresAt || opp.registrationWindow) && (
          <span className="inline-flex items-center gap-1 text-[var(--status-warning-fg)]">
            <CalendarClock className="h-3 w-3" />
            {opp.expiresAt
              ? `Deadline ${opp.expiresAt.slice(0, 10)}`
              : opp.registrationWindow}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-primary)] pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={handlers.busy}
            onClick={() =>
              void handlers.onSendAction({
                message: `Find recruiter contacts for ${opp.title} at ${opp.company}`,
                action: "find_recruiter",
                jobId: opp.id,
              })
            }
            className="rounded-md border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            Recruiter
          </button>
          <button
            type="button"
            disabled={handlers.busy}
            onClick={() =>
              void handlers.onSendAction({
                message: `Draft an application email for ${opp.title} at ${opp.company}`,
                action: "draft_email",
                jobId: opp.id,
              })
            }
            className="rounded-md border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            Draft email
          </button>
          <button
            type="button"
            disabled={handlers.busy}
            onClick={() =>
              void handlers.onSendAction({
                message: `Help me prepare for the interview for ${opp.title} at ${opp.company}`,
                action: "interview_prep",
                jobId: opp.id,
              })
            }
            className="rounded-md border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            Interview prep
          </button>
          <button
            type="button"
            disabled={handlers.busy}
            onClick={() =>
              void handlers.onSendAction({
                message: `Track ${opp.title} at ${opp.company}`,
                action: "track_application",
                jobId: opp.id,
              })
            }
            className="rounded-md border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            Track
          </button>
        </div>

        <div className="flex items-center gap-3 text-[11.5px] font-medium">
          <a
            href={opp.originalAnnouncementUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:underline"
          >
            Source
            <ExternalLink className="h-3 w-3" />
          </a>
          {opp.officialApplicationUrl && (
            <a
              href={opp.officialApplicationUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--fg-primary)] hover:underline"
            >
              Official apply
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <Link
            href={`/discover/opportunities/${opp.id}`}
            className="inline-flex items-center gap-0.5 text-[var(--fg-primary)] hover:underline"
          >
            Prep pack
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </Card>
  );
}

function ResumeOnboardingCard({
  attachment,
  handlers,
}: {
  attachment: Extract<ChatAttachment, { type: "resume_onboarding" }>;
  handlers: ChatAttachmentHandlers;
}) {
  const {
    profile,
    confirmAllProfile,
    savePersonalProfile,
    saveJobPreferences,
    addEducation,
    notify,
  } = useKokomi();

  const [yearsExp, setYearsExp] = useState(
    profile.yearsExperience !== null ? String(profile.yearsExperience) : ""
  );
  const [fresher, setFresher] = useState<boolean>(
    profile.identifiesAsFresher ?? true
  );
  const [titles, setTitles] = useState(
    profile.jobPreferences.preferredTitles.join(", ") ||
      profile.headline ||
      ""
  );
  const [cities, setCities] = useState(
    profile.jobPreferences.preferredLocations.join(", ") || ""
  );
  const [workModes, setWorkModes] = useState<WorkMode[]>(
    profile.jobPreferences.workModes.length > 0
      ? profile.jobPreferences.workModes
      : ["Hybrid", "Remote"]
  );
  const [expLevel, setExpLevel] = useState<ExperienceLevelPreference>(
    profile.jobPreferences.experienceLevel || "Entry"
  );
  const [degreeInput, setDegreeInput] = useState(
    profile.education[0]?.degree || ""
  );
  const [institutionInput, setInstitutionInput] = useState(
    profile.education[0]?.institution || ""
  );
  const [gradYearInput, setGradYearInput] = useState(
    profile.education[0]?.graduationYear || ""
  );
  const [saving, setSaving] = useState(false);

  const missing = attachment.missingPreferences;
  const needExp = missing.includes("experienceConfirmation");
  const needTitles = missing.includes("preferredTitles");
  const needCities = missing.includes("preferredLocations");
  const needModes = missing.includes("workModes");
  const needLevel = missing.includes("experienceLevel");
  const needEdu = missing.includes("education");

  const toggleMode = (mode: WorkMode) => {
    setWorkModes((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  };

  const handleConfirmSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (attachment.unconfirmedCount > 0) {
        await confirmAllProfile();
      }
      if (needExp) {
        const yrs = yearsExp.trim() === "" ? 0 : Math.max(0, Number(yearsExp));
        await savePersonalProfile({
          yearsExperience: Number.isNaN(yrs) ? 0 : Math.round(yrs),
          identifiesAsFresher: yrs === 0 ? fresher : false,
          experienceConfirmed: true,
        });
      }
      if (needEdu && degreeInput.trim() && profile.education.length === 0) {
        await addEducation({
          institution: institutionInput.trim() || "University",
          degree: degreeInput.trim(),
          graduationYear: gradYearInput.trim(),
          gradeOrCgpa: "",
          confirmed: true,
        });
      }
      if (needTitles || needCities || needModes || needLevel) {
        await saveJobPreferences({
          ...profile.jobPreferences,
          preferredTitles: titles
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          preferredLocations: cities
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          workModes,
          experienceLevel: expLevel,
          confirmed: true,
        });
      }

      await handlers.onSendAction({
        message: "Profile and Indian job preferences confirmed — find my matching opportunities.",
        action: "confirm_onboarding",
      });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not save onboarding details",
        "danger"
      );
    } finally {
      setSaving(false);
    }
  };

  const nothingMissing =
    attachment.unconfirmedCount === 0 && missing.length === 0;

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="break-words [overflow-wrap:anywhere] text-xs font-semibold text-[var(--fg-primary)]">
            Resume &amp; Profile Confirmation · {attachment.fileName}
          </p>
          <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
            {attachment.summaryNote}
          </p>
        </div>
        <Link
          href="/resume"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-primary)] hover:underline"
        >
          Full Profile Editor
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      {attachment.warnings.length > 0 && (
        <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-2.5 text-[11px] text-[var(--status-warning-fg)]">
          {attachment.warnings.join(" ")}
        </div>
      )}

      {/* Extracted / Confirmed Profile Summary */}
      <div className="space-y-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {profile.fullName && (
            <Badge tone={profile.personalConfirmed ? "success" : "warning"}>
              {profile.fullName}
            </Badge>
          )}
          <Badge tone="neutral" mono>
            {profile.skills.length} skills ({profile.skills.filter((s) => s.confirmed).length} confirmed)
          </Badge>
          {profile.experienceConfirmed && profile.yearsExperience !== null && (
            <Badge tone="success" mono>
              Exp: {profile.yearsExperience}y
              {profile.identifiesAsFresher ? " · Fresher" : ""}
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 gap-x-4 gap-y-1 text-[var(--fg-secondary)] sm:grid-cols-2">
          <p className="truncate">
            <span className="font-medium text-[var(--fg-primary)]">Email: </span>
            {profile.email || "Not found"}
          </p>
          <p className="truncate">
            <span className="font-medium text-[var(--fg-primary)]">Phone: </span>
            {profile.phone || "Not found"}
          </p>
          <p className="truncate">
            <span className="font-medium text-[var(--fg-primary)]">Location: </span>
            {profile.currentLocation || "Not found"}
          </p>
          <p className="truncate">
            <span className="font-medium text-[var(--fg-primary)]">GitHub: </span>
            {profile.githubUrl || "Not found"}
          </p>
          <p className="truncate">
            <span className="font-medium text-[var(--fg-primary)]">LinkedIn: </span>
            {profile.linkedinUrl || "Not found"}
          </p>
          <p className="truncate">
            <span className="font-medium text-[var(--fg-primary)]">Portfolio: </span>
            {profile.portfolioUrl || "Not found"}
          </p>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--border-primary)] pt-1.5 font-mono text-[10.5px] text-[var(--fg-secondary)]">
          <span>Education: {profile.education.length}</span>
          <span>Experience: {profile.experience.length}</span>
          <span>Projects: {profile.projects.length}</span>
        </div>
      </div>

      {!nothingMissing && (
        <form onSubmit={handleConfirmSave} className="space-y-3 border-t border-[var(--border-primary)] pt-3 text-xs">
          {attachment.unconfirmedCount > 0 && (
            <p className="text-[11px] text-[var(--status-warning-fg)]">
              Submitting confirms {attachment.unconfirmedCount} extracted profile item(s). You can fine-tune skill proficiencies anytime on Resume &amp; Profile.
            </p>
          )}

          {needExp && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="block text-[11px] font-medium text-[var(--fg-secondary)]">
                  Professional experience (years)
                </span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={yearsExp}
                  onChange={(e) => setYearsExp(e.target.value)}
                  placeholder="0"
                  required
                  className="h-8 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
                />
              </label>
              <label className="flex items-end gap-2 pb-1.5">
                <input
                  type="checkbox"
                  checked={fresher}
                  onChange={(e) => setFresher(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-primary)]"
                />
                <span className="text-[11px] text-[var(--fg-primary)]">
                  Apply as fresher / recent grad
                </span>
              </label>
            </div>
          )}

          {needTitles && (
            <label className="block space-y-1">
              <span className="block text-[11px] font-medium text-[var(--fg-secondary)]">
                Target roles (comma-separated)
              </span>
              <input
                type="text"
                value={titles}
                onChange={(e) => setTitles(e.target.value)}
                placeholder="Software Engineer, Frontend Developer"
                required
                className="h-8 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
              />
            </label>
          )}

          {needCities && (
            <label className="block space-y-1">
              <span className="block text-[11px] font-medium text-[var(--fg-secondary)]">
                Preferred Indian cities (comma-separated)
              </span>
              <input
                type="text"
                value={cities}
                onChange={(e) => setCities(e.target.value)}
                placeholder="Bengaluru, Pune, Hyderabad, Remote"
                required
                className="h-8 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
              />
            </label>
          )}

          {needModes && (
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-[var(--fg-secondary)]">
                Work arrangement
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(["Remote", "Hybrid", "On-site"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleMode(m)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                      workModes.includes(m)
                        ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                        : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}

          {needLevel && (
            <label className="block space-y-1">
              <span className="block text-[11px] font-medium text-[var(--fg-secondary)]">
                Experience level
              </span>
              <select
                value={expLevel}
                onChange={(e) =>
                  setExpLevel(e.target.value as ExperienceLevelPreference)
                }
                className="h-8 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2 text-xs"
              >
                <option value="Entry">Entry / Fresher</option>
                <option value="Mid">Mid-level</option>
                <option value="Senior">Senior</option>
                <option value="Staff+">Staff+</option>
              </select>
            </label>
          )}

          {needEdu && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={degreeInput}
                onChange={(e) => setDegreeInput(e.target.value)}
                placeholder="Degree (e.g. B.Tech CS)"
                className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
              />
              <input
                type="text"
                value={institutionInput}
                onChange={(e) => setInstitutionInput(e.target.value)}
                placeholder="College / University"
                className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
              />
              <input
                type="text"
                value={gradYearInput}
                onChange={(e) => setGradYearInput(e.target.value)}
                placeholder="Grad year (e.g. 2026)"
                className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={saving || handlers.busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3.5 py-2 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {saving ? "Saving & discovering..." : "Confirm & Find Jobs"}
          </button>
        </form>
      )}
    </Card>
  );
}

function EmailDraftAttachmentCard({
  att,
}: {
  att: Extract<ChatAttachment, { type: "email_draft" }>;
}) {
  const { notify, createDraftFromDiscoveredJob, settings } = useKokomi();
  const router = useRouter();
  const [subject, setSubject] = useState(att.subject);
  const [body, setBody] = useState(att.body);
  const [approved, setApproved] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      notify("Copied email subject and body", "success");
    } catch {
      notify("Clipboard unavailable", "warning");
    }
  };

  const handleOpenOutreach = () => {
    const draftId = createDraftFromDiscoveredJob(
      {
        id: att.jobId,
        company: att.company,
        title: att.title,
      } as DiscoveredOpportunity,
      {
        opportunityId: att.jobId,
        eligibilityVerdict: "Potentially eligible",
        whyItMatches: [],
        missingRequirements: [],
        officialDestinationUrl: att.applicationUrl,
        destinationStatusNote: "",
        recruiterContacts: [],
        recruiterStatusNote: att.recipientNote,
        formFields: [],
        profileReadinessGaps: [],
        tailoredEmailSubject: subject,
        tailoredEmailBody: body,
        interviewPrepChecklist: [],
      }
    );
    router.push(`/outreach?draft=${draftId}`);
  };

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Mail className="h-4 w-4 shrink-0 text-[var(--fg-secondary)]" />
          <p className="break-words [overflow-wrap:anywhere] text-xs font-semibold text-[var(--fg-primary)]">
            Personalized Draft · {att.company} ({att.title})
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {att.confidenceLabel && (
            <Badge
              tone={
                att.confidenceLabel === "Verified public source"
                  ? "success"
                  : att.confidenceLabel === "Unconfirmed"
                    ? "warning"
                    : "muted"
              }
            >
              {att.confidenceLabel}
            </Badge>
          )}
          <Badge tone={approved ? "success" : "warning"}>
            {approved ? "Approved for Outreach" : "Needs Explicit Approval"}
          </Badge>
        </div>
      </div>
      <p className="break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
        {att.recipientNote}
      </p>
      <p className="text-[10.5px] text-[var(--fg-muted)]">
        {settings.gmailConnectedPreview && settings.gmailAddress
          ? `Gmail connected preview (${settings.gmailAddress}) — requires explicit approval in Email Outreach before sending.`
          : "Gmail not connected yet — copy draft or review & send after configuring Email Outreach."}
      </p>
      <input
        type="text"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        aria-label="Draft subject"
        className="h-8 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs font-medium text-[var(--fg-primary)]"
      />
      <textarea
        rows={8}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="Draft body"
        className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs leading-relaxed text-[var(--fg-primary)]"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-xs text-[var(--fg-primary)]">
          <input
            type="checkbox"
            checked={approved}
            onChange={(e) => setApproved(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-primary)]"
          />
          I reviewed and approve this message
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium hover:border-[var(--border-strong)]"
          >
            <Copy className="h-3 w-3" />
            Copy
          </button>
          <button
            type="button"
            onClick={handleOpenOutreach}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90"
          >
            Open in Email Outreach
          </button>
        </div>
      </div>
    </Card>
  );
}

function TrackedApplicationCard({
  att,
}: {
  att: Extract<ChatAttachment, { type: "application_tracked" }>;
}) {
  const { updateTrackedApplication } = useKokomi();
  const [app, setApp] = useState(att.application);
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      const updated = await updateTrackedApplication(app.id, {
        status: "Submitted",
        confirmSubmission: true,
      });
      if (updated) setApp(updated);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[var(--fg-primary)]">
            {app.title} · {app.company}
          </p>
          <p className="text-[11px] text-[var(--fg-secondary)]">{att.note}</p>
        </div>
        <Badge tone={app.submissionConfirmed ? "success" : "warning"}>
          {app.status}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-primary)] pt-2.5 text-xs">
        <Link
          href="/applications"
          className="inline-flex items-center gap-1 font-medium text-[var(--fg-primary)] hover:underline"
        >
          View Applications Pipeline
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        {!app.submissionConfirmed && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Confirm I Submitted
          </button>
        )}
      </div>
    </Card>
  );
}

export function ChatAttachmentsRenderer({
  attachments,
  handlers,
}: {
  attachments: ChatAttachment[];
  handlers: ChatAttachmentHandlers;
}) {
  const [manualText, setManualText] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualCompany, setManualCompany] = useState("");

  if (attachments.length === 0) return null;

  return (
    <div className="mt-3 min-w-0 space-y-3">
      {attachments.map((att, idx) => {
        if (att.type === "jobs") {
          return (
            <div key={idx} className="min-w-0 space-y-2.5">
              <p className="break-words [overflow-wrap:anywhere] font-mono text-[11px] uppercase tracking-wider text-[var(--fg-secondary)]">
                {att.title} ({att.jobs.length})
              </p>
              {att.jobs.map((opp, jobIdx) => (
                <ChatJobCard
                  key={opp.id}
                  opp={opp}
                  index={jobIdx}
                  handlers={handlers}
                />
              ))}
            </div>
          );
        }

        if (att.type === "linkedin_manual_prompt") {
          return (
            <LinkedInManualPromptCard
              key={idx}
              att={att}
              handlers={handlers}
            />
          );
        }

        if (att.type === "linkedin_intelligence") {
          return (
            <LinkedInIntelligenceCard
              key={idx}
              report={att.report}
              screenshotPreviewName={att.screenshotPreviewName}
              handlers={handlers}
            />
          );
        }

        if (att.type === "job_inspection") {
          if (att.needsManualDescription) {
            return (
              <Card key={idx} className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--fg-primary)]">
                    Manual Job Description Input
                  </p>
                  <a
                    href={att.submittedUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={att.submittedUrl}
                    className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-soft-fg)] hover:border-[var(--accent-primary)] hover:underline"
                  >
                    <span className="truncate">{formatCompactUrl(att.submittedUrl)}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </div>
                <p className="break-words [overflow-wrap:anywhere] text-xs text-[var(--fg-secondary)]">
                  {att.accessNote}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Role title (optional)"
                    className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    value={manualCompany}
                    onChange={(e) => setManualCompany(e.target.value)}
                    placeholder="Company name (optional)"
                    className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
                  />
                </div>
                <textarea
                  rows={4}
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="Paste the job description text here..."
                  className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs"
                />
                <button
                  type="button"
                  disabled={handlers.busy || manualText.trim().length < 20}
                  onClick={() =>
                    void handlers.onSendAction({
                      message: `Analyze pasted description (${formatCompactUrl(att.submittedUrl)})`,
                      action: "paste_url",
                      url: att.submittedUrl,
                      jobTitle: manualTitle,
                      company: manualCompany,
                      manualDescription: manualText,
                    })
                  }
                  className="rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  Analyze Pasted Description
                </button>
              </Card>
            );
          }

          return (
            <div key={idx} className="space-y-3">
              {att.opportunity && (
                <ChatJobCard opp={att.opportunity} handlers={handlers} />
              )}
              {att.responsibilities.length > 0 && (
                <Card className="space-y-2 p-4 text-xs">
                  <p className="font-semibold text-[var(--fg-primary)]">
                    Extracted Responsibilities
                  </p>
                  <ul className="list-disc space-y-1 break-words [overflow-wrap:anywhere] pl-4 text-[var(--fg-secondary)]">
                    {att.responsibilities.map((r, i) => (
                      <li key={i} className="break-words [overflow-wrap:anywhere]">{r}</li>
                    ))}
                  </ul>
                </Card>
              )}
              {att.recruiterLookup && (
                <RecruiterSection lookup={att.recruiterLookup} />
              )}
            </div>
          );
        }

        if (att.type === "recruiter") {
          return <RecruiterSection key={idx} lookup={att.lookup} />;
        }

        if (att.type === "resume_onboarding") {
          return (
            <ResumeOnboardingCard
              key={idx}
              attachment={att}
              handlers={handlers}
            />
          );
        }

        if (att.type === "comparison") {
          return (
            <Card key={idx} className="overflow-hidden p-4">
              <p className="mb-3 text-xs font-semibold text-[var(--fg-primary)]">
                Side-by-Side Comparison
              </p>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {att.jobs.map((j) => (
                  <div
                    key={j.id}
                    className="space-y-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs"
                  >
                    <p className="font-semibold text-[var(--fg-primary)]">
                      {j.company} · {j.title}
                    </p>
                    <p className="text-[var(--fg-secondary)]">
                      {j.location} ({j.workArrangement}) · Match:{" "}
                      <span className="font-mono font-semibold text-[var(--fg-primary)]">
                        {j.relevanceScore}%
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--fg-secondary)]">
                      <span className="font-medium text-[var(--fg-primary)]">
                        Matched:
                      </span>{" "}
                      {j.matchedSkills.join(", ") || "None"}
                    </p>
                    <p className="text-[11px] text-[var(--fg-secondary)]">
                      <span className="font-medium text-[var(--fg-primary)]">
                        Missing:
                      </span>{" "}
                      {j.missingSkills.slice(0, 4).join(", ") || "None"}
                    </p>
                    <p className="text-[11px] text-[var(--fg-secondary)]">
                      Vacancy: {j.verificationStatus} · Eligibility:{" "}
                      {j.eligibility.verdict}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          );
        }

        if (att.type === "email_draft") {
          return <EmailDraftAttachmentCard key={idx} att={att} />;
        }

        if (att.type === "interview_prep") {
          return (
            <Card key={idx} className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--fg-secondary)]" />
                <p className="text-xs font-semibold text-[var(--fg-primary)]">
                  Interview Prep · {att.company} ({att.title})
                </p>
              </div>
              <ul className="space-y-2 text-xs">
                {att.checklist.map((item, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5"
                  >
                    <p className="break-words [overflow-wrap:anywhere] font-medium text-[var(--fg-primary)]">
                      {item.topic}
                    </p>
                    <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-[11px] text-[var(--fg-secondary)]">
                      {item.reason}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          );
        }

        if (att.type === "application_tracked") {
          return <TrackedApplicationCard key={idx} att={att} />;
        }

        return null;
      })}
    </div>
  );
}
