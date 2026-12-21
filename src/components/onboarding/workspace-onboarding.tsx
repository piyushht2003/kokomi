"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileText, SlidersHorizontal, Sparkles, UserRound } from "lucide-react";
import { ResumeUploadCard } from "@/components/resume/resume-upload-card";
import { PersonalInfoSection } from "@/components/resume/personal-info-section";
import { SkillsSection } from "@/components/resume/skills-section";
import { ExperienceSection } from "@/components/resume/experience-section";
import { EducationSection } from "@/components/resume/education-section";
import { ProjectsSection } from "@/components/resume/projects-section";
import { PreferencesSection } from "@/components/resume/preferences-section";
import { useKokomi } from "@/context/kokomi-context";

const PROGRESS_KEY = "kokomi.workspace.onboarding.v1";
const steps = ["Resume", "Review", "Preferences", "Ready"];
type Step = 0 | 1 | 2 | 3;
type Progress = { step: Step; complete: boolean };

function readProgress(): Progress {
  try {
    const value = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || "null");
    if (value && Number.isInteger(value.step) && value.step >= 0 && value.step <= 3) {
      return { step: value.step as Step, complete: value.complete === true };
    }
  } catch { /* Storage can be unavailable in private browsing. */ }
  return { step: 0, complete: false };
}

export function WorkspaceOnboarding({ children }: { children: React.ReactNode }) {
  const { profile, profileLoaded } = useKokomi();
  const [progress, setProgress] = useState<Progress | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const showSetup = progress !== null && !progress.complete;
  useEffect(() => { setProgress(readProgress()); }, []);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!showSetup || !dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, [showSetup]);

  const update = (next: Progress) => {
    setProgress(next);
    try { window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next)); } catch { /* Keep this visit usable. */ }
  };
  const go = (step: Step) => update({ step, complete: false });

  if (!progress) return <div className="p-8 text-sm text-[var(--fg-secondary)]" role="status">Loading workspace…</div>;
  if (progress.complete) return <>{children}</>;

  const { step } = progress;
  const headings = ["Let’s get to know you.", "Review your profile.", "What are you looking for?", "Your career workspace is ready."];
  const descriptions = [
    "Upload a resume to bring your experience and skills into KOKOMI. You can also do this later.",
    "Check the extracted details, edit anything that needs correcting, and confirm the information you want to use.",
    "Set your role and location preferences to guide job discovery. You can change them anytime.",
    "Start exploring jobs and career insights. You can update your profile whenever you need to.",
  ];
  const Icons = [FileText, UserRound, SlidersHorizontal, Sparkles];
  const CurrentIcon = Icons[step];

  return (
    <>
    {children}
    <dialog ref={dialogRef} className="onboarding-workspace" aria-labelledby="onboarding-title" onCancel={(event) => event.preventDefault()}>
      <div className="onboarding-inner">
        <ol className="onboarding-steps" aria-label="Setup progress">
          {steps.map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined} className={index <= step ? "is-reached" : ""}>
              <span>{index < step ? <Check size={14} /> : index + 1}</span>{label}
            </li>
          ))}
        </ol>
        <header className="onboarding-heading">
          <span className="onboarding-icon"><CurrentIcon size={22} /></span>
          <p>Workspace setup · Step {step + 1} of 4</p>
          <h1 id="onboarding-title">{headings[step]}</h1>
          <div>{descriptions[step]}</div>
        </header>
        <div className="onboarding-content">
          {step === 0 && <ResumeUploadCard />}
          {step === 1 && (profileLoaded ? <>
            <PersonalInfoSection /><SkillsSection /><ExperienceSection /><EducationSection /><ProjectsSection />
          </> : <p role="status">Loading your profile…</p>)}
          {step === 2 && (profileLoaded ? <PreferencesSection key={JSON.stringify(profile.jobPreferences)} onSaved={() => go(3)} /> : <p role="status">Loading preferences…</p>)}
          {step === 3 && <div className="onboarding-ready"><Check size={20} /> Setup complete</div>}
        </div>
        <footer className="onboarding-actions">
          {step > 0 && step < 3 && <button type="button" className="onboarding-back" onClick={() => go(step === 1 || !profile.activeResume ? 0 : 1)}><ArrowLeft size={16} /> Back</button>}
          {step === 0 && <>
            <button type="button" className="onboarding-back" onClick={() => go(2)}>Skip for now</button>
            {profile.activeResume && <button type="button" className="onboarding-next" onClick={() => go(1)}>Review profile <ArrowRight size={16} /></button>}
          </>}
          {step === 1 && <button type="button" className="onboarding-next" onClick={() => go(2)}>Continue <ArrowRight size={16} /></button>}
          {step === 2 && <button type="button" className="onboarding-back" onClick={() => go(3)}>Skip preferences</button>}
          {step === 3 && <button type="button" className="onboarding-next" onClick={() => update({ step: 3, complete: true })}>Start exploring <ArrowRight size={16} /></button>}
        </footer>
      </div>
    </dialog>
    </>
  );
}
