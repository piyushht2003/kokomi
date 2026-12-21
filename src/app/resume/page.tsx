"use client";

import React, { useState } from "react";
import { Check, CheckCheck, Sparkles } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ResumeUploadCard } from "@/components/resume/resume-upload-card";
import { PersonalInfoSection } from "@/components/resume/personal-info-section";
import { SkillsSection } from "@/components/resume/skills-section";
import { EducationSection } from "@/components/resume/education-section";
import { ExperienceSection } from "@/components/resume/experience-section";
import { ProjectsSection } from "@/components/resume/projects-section";
import { PreferencesSection } from "@/components/resume/preferences-section";
import { useKokomi } from "@/context/kokomi-context";

export default function ResumeProfilePage() {
  const { profile, profileLoaded, confirmAllProfile, notify } = useKokomi();
  const [confirmingAll, setConfirmingAll] = useState(false);

  const unconfirmedCount =
    (!profile.personalConfirmed && Boolean(profile.fullName || profile.email)
      ? 1
      : 0) +
    profile.skills.filter((s) => !s.confirmed).length +
    profile.education.filter((e) => !e.confirmed).length +
    profile.experience.filter((e) => !e.confirmed).length +
    profile.projects.filter((p) => !p.confirmed).length;

  const confirmedSkillsCount = profile.skills.filter((s) => s.confirmed).length;

  const handleConfirmAll = async () => {
    setConfirmingAll(true);
    try {
      await confirmAllProfile();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to confirm profile",
        "danger"
      );
    } finally {
      setConfirmingAll(false);
    }
  };

  if (!profileLoaded) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        meta={
          <>
            <Badge tone="muted" mono>
              {confirmedSkillsCount} confirmed skill
              {confirmedSkillsCount === 1 ? "" : "s"}
            </Badge>
            {unconfirmedCount > 0 ? (
              <Badge tone="warning" mono>
                {unconfirmedCount} AI-extracted to review
              </Badge>
            ) : profile.activeResume ? (
              <Badge tone="success" mono>
                Profile reviewed
              </Badge>
            ) : null}
          </>
        }
        title="Resume & Profile"
        subtitle="Upload your PDF resume, review extracted information, set skill proficiencies, and save your confirmed candidate profile."
        actions={
          unconfirmedCount > 0 ? (
            <button
              type="button"
              disabled={confirmingAll}
              onClick={() => void handleConfirmAll()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {confirmingAll
                ? "Confirming..."
                : `Confirm all (${unconfirmedCount})`}
            </button>
          ) : undefined
        }
      />

      {/* Visual Status Legend */}
      <Card className="flex flex-col gap-3 bg-[var(--bg-muted)]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Badge tone="success">
              <Check className="h-3 w-3" />
              Confirmed
            </Badge>
            <span className="text-[var(--fg-secondary)]">
              Saved to database &amp; active for job matching
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="warning">
              <Sparkles className="h-3 w-3" />
              AI-extracted
            </Badge>
            <span className="text-[var(--fg-secondary)]">
              Needs your review — edit or confirm
            </span>
          </div>
        </div>
      </Card>

      {/* PDF Upload & Extraction */}
      <ResumeUploadCard />

      {/* Main Editable Candidate Profile */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.35fr)]">
        <div className="min-w-0 space-y-6">
          <PersonalInfoSection />
          <SkillsSection />
        </div>

        <div className="min-w-0 space-y-6">
          <ExperienceSection />
          <EducationSection />
          <ProjectsSection />
          <PreferencesSection key={JSON.stringify(profile.jobPreferences)} />
        </div>
      </div>
    </div>
  );
}
