"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  Mail,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
} from "lucide-react";
import { KokomiWordmark } from "@/components/brand/kokomi-logo";

interface ScenarioSpec {
  id: string;
  label: string;
  shortTag: string;
  urlDisplay: string;
  statusBadge: string;
  statusTone: "verified" | "caution" | "excluded";
  role: string;
  company: string;
  location: string;
  workMode: string;
  verdictTitle: string;
  verdictReason: string;
  matchedSkills: string[];
  missingSkills: string[];
  checks: Array<{ label: string; ok: boolean }>;
  recruiter: {
    name: string;
    designation: string;
    provenanceLabel: "From public page" | "No public email";
    provenanceTone: "success" | "muted";
    contactDetail: string;
    sourceNote: string;
  };
  emailDraft: {
    recipient: string;
    subject: string;
    body: string;
  };
}

const SCENARIOS: ScenarioSpec[] = [
  {
    id: "verified",
    label: "Vellum Labs",
    shortTag: "Good fit",
    urlDisplay: "linkedin.com/jobs/view/frontend-engineer-vellum-4189",
    statusBadge: "Verified",
    statusTone: "verified",
    role: "Frontend Engineer",
    company: "Vellum Labs",
    location: "Bengaluru, India",
    workMode: "Hybrid",
    verdictTitle: "Good fit · Profile matches",
    verdictReason:
      "Matches your React & TypeScript skills and Bengaluru city choice. The apply link goes directly to careers.vellum.example.",
    matchedSkills: ["React (Advanced)", "TypeScript (Intermediate)", "Next.js", "Tailwind CSS"],
    missingSkills: ["GraphQL"],
    checks: [
      { label: "Apply link matches the company's official career site", ok: true },
      { label: "Recruiter contact listed publicly on their team page", ok: true },
      { label: "City & fresher experience level match your profile", ok: true },
    ],
    recruiter: {
      name: "Ananya Verma",
      designation: "Technical Recruiter · Frontend Systems",
      provenanceLabel: "From public page",
      provenanceTone: "success",
      contactDetail: "ananya.verma@vellum.example",
      sourceNote: "Found on the official Vellum careers page · checked today",
    },
    emailDraft: {
      recipient: "ananya.verma@vellum.example",
      subject: "Frontend Engineer role — React & TypeScript background",
      body: "Hi Ananya, I came across the Frontend Engineer opening at Vellum Labs. I'm based in Bengaluru with hands-on projects in React, TypeScript, and Next.js, and would love to share my resume.",
    },
  },
  {
    id: "unavailable",
    label: "FinEdge India",
    shortTag: "No email found",
    urlDisplay: "linkedin.com/jobs/view/software-engineer-i-finedge-9042",
    statusBadge: "Verified",
    statusTone: "verified",
    role: "Software Engineer I (Fresher)",
    company: "FinEdge India",
    location: "Remote (India)",
    workMode: "Remote",
    verdictTitle: "Eligible · Honest email limit",
    verdictReason:
      "Your 2026 batch and B.Tech degree qualify. No public recruiter email turned up, so KOKOMI leaves it blank instead of guessing.",
    matchedSkills: ["JavaScript (Advanced)", "React", "Node.js", "PostgreSQL"],
    missingSkills: ["Docker", "Redis"],
    checks: [
      { label: "Role confirmed open on official Lever job board", ok: true },
      { label: "Open to remote applicants residing in India", ok: true },
      { label: "No public personal email published for recruiter", ok: false },
    ],
    recruiter: {
      name: "Rohan Deshmukh",
      designation: "Engineering Talent Lead",
      provenanceLabel: "No public email",
      provenanceTone: "muted",
      contactDetail: "No public email found — apply via their official careers portal",
      sourceNote: "Public LinkedIn profile linked · KOKOMI never guesses work emails",
    },
    emailDraft: {
      recipient: "No public email found (apply via careers link / LinkedIn)",
      subject: "Software Engineer I — 2026 Graduate Application",
      body: "Hi Rohan, I just applied for the Software Engineer I role on FinEdge India's careers page. I've built projects using React, Node.js, and PostgreSQL and wanted to introduce myself.",
    },
  },
  {
    id: "flagged",
    label: "Suspicious Post",
    shortTag: "Flagged",
    urlDisplay: "linkedin.com/jobs/view/urgent-remote-dev-pay-7731",
    statusBadge: "Flagged",
    statusTone: "excluded",
    role: "Junior Web Developer",
    company: "Apex Global Careers",
    location: "Unspecified",
    workMode: "Remote",
    verdictTitle: "Flagged · Looks unsafe",
    verdictReason:
      "Links out to an unrelated site asking for a training deposit. Automatically filtered out so you don't waste time or risk scams.",
    matchedSkills: ["HTML / CSS"],
    missingSkills: ["Official company domain"],
    checks: [
      { label: "Apply link doesn't match any official company site", ok: false },
      { label: "Role missing from company's real careers portal", ok: false },
      { label: "Asks applicants for an upfront fee or deposit", ok: false },
    ],
    recruiter: {
      name: "Unverified job poster",
      designation: "Third-party account",
      provenanceLabel: "No public email",
      provenanceTone: "muted",
      contactDetail: "Blocked — unsafe external contact",
      sourceNote: "Skipped automatically before drafting an email",
    },
    emailDraft: {
      recipient: "Email draft turned off for flagged links",
      subject: "Hold off — this post failed domain checks",
      body: "KOKOMI pauses email drafting whenever a job link points to a suspicious domain or asks for money.",
    },
  },
];

const VIEWS = [
  { id: 0, label: "Overview", icon: BriefcaseBusiness },
  { id: 1, label: "Company & contacts", icon: Users },
  { id: 2, label: "Email draft", icon: Mail },
] as const;

export function WorkflowPreview() {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [view, setView] = useState<number>(0);

  const scenario = SCENARIOS[scenarioIdx] ?? SCENARIOS[0];

  return (
    <div className="preview-stage" id="preview">
      <div className="preview-scenario-bar">
        <span className="preview-scenario-caption">
          <SlidersHorizontal size={13} />
          Try a sample job:
        </span>
        <div className="preview-scenario-pills" role="tablist" aria-label="Sample job previews">
          {SCENARIOS.map((item, idx) => {
            const active = idx === scenarioIdx;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScenarioIdx(idx)}
                className={`preview-scenario-btn ${active ? "is-active" : ""}`}
              >
                <span className={`preview-dot tone-${item.statusTone}`} />
                <span>{item.label}</span>
                <span className="preview-btn-tag">{item.shortTag}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="preview-window">
        <aside className="preview-sidebar" aria-label="Sample workspace sidebar">
          <KokomiWordmark size="sm" />
          <div className="preview-side-items">
            <button
              type="button"
              onClick={() => setView(0)}
              className={view === 0 ? "is-active" : ""}
            >
              <BriefcaseBusiness size={14} /> Overview
            </button>
            <button
              type="button"
              onClick={() => setView(1)}
              className={view === 1 ? "is-active" : ""}
            >
              <Users size={14} /> Company &amp; contacts
            </button>
            <button
              type="button"
              onClick={() => setView(2)}
              className={view === 2 ? "is-active" : ""}
            >
              <Mail size={14} /> Email draft
            </button>
          </div>
          <div className="preview-sidebar-label">
            <span>Workspace preview</span>
            <small>Sample data only</small>
          </div>
        </aside>

        <div className="preview-main">
          <div className="preview-titlebar">
            <div className="preview-title-left">
              <span className="preview-traffic" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>kokomi · Job check preview</span>
            </div>
            <span className="preview-sample">Example data</span>
          </div>

          <div className="preview-body">
            <div className="preview-url">
              <Link2 size={15} className="shrink-0" />
              <span className="font-mono">{scenario.urlDisplay}</span>
              <span className={`preview-status-pill tone-${scenario.statusTone}`}>
                {scenario.statusTone === "verified" ? (
                  <ShieldCheck size={12} />
                ) : scenario.statusTone === "excluded" ? (
                  <AlertTriangle size={12} />
                ) : (
                  <ShieldAlert size={12} />
                )}
                {scenario.statusBadge}
              </span>
            </div>

            <div className="preview-tabs" aria-label="Preview sections">
              {VIEWS.map(({ id, label, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                >
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>

            <div
              key={`${scenario.id}-${view}`}
              className="preview-content preview-panel-enter"
              aria-live="polite"
            >
              {view === 0 && (
                <>
                  <div className="preview-content-top">
                    <div>
                      <div className="preview-section-label">Role &amp; resume fit</div>
                      <h3>{scenario.role}</h3>
                      <p className="preview-muted">
                        <strong>{scenario.company}</strong>
                        <span>·</span>
                        <MapPin size={13} />
                        {scenario.location} ({scenario.workMode})
                      </p>
                    </div>
                    <span className={`preview-fit-pill tone-${scenario.statusTone}`}>
                      {scenario.verdictTitle}
                    </span>
                  </div>

                  <p className="preview-verdict-copy">{scenario.verdictReason}</p>

                  <div className="preview-detail-grid">
                    <div className="preview-detail">
                      <span>Matching skills</span>
                      <div className="preview-tags">
                        {scenario.matchedSkills.map((skill) => (
                          <b key={skill} className="is-match">
                            <Check size={11} /> {skill}
                          </b>
                        ))}
                      </div>
                    </div>
                    <div className="preview-detail">
                      <span>Missing skills</span>
                      <div className="preview-tags">
                        {scenario.missingSkills.map((skill) => (
                          <b key={skill} className="is-gap">
                            {skill}
                          </b>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {view === 1 && (
                <>
                  <div className="preview-content-top">
                    <div>
                      <div className="preview-section-label">Verification &amp; hiring contact</div>
                      <h3>{scenario.recruiter.name}</h3>
                      <p className="preview-muted">
                        <UserCheck size={13} />
                        {scenario.recruiter.designation} · {scenario.company}
                      </p>
                    </div>
                    <span className={`preview-fit-pill tone-${scenario.recruiter.provenanceTone}`}>
                      {scenario.recruiter.provenanceLabel}
                    </span>
                  </div>

                  <div className="preview-contact-box">
                    <span className="font-mono">{scenario.recruiter.contactDetail}</span>
                    <small>{scenario.recruiter.sourceNote}</small>
                  </div>

                  <ul className="preview-check-list">
                    {scenario.checks.map((chk) => (
                      <li key={chk.label} className={chk.ok ? "is-ok" : "is-warn"}>
                        {chk.ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                        <span>{chk.label}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {view === 2 && (
                <>
                  <div className="preview-content-top">
                    <div>
                      <div className="preview-section-label">Personalized email draft</div>
                      <h3>{scenario.emailDraft.subject}</h3>
                      <p className="preview-muted">
                        To: <span className="font-mono">{scenario.emailDraft.recipient}</span>
                      </p>
                    </div>
                    <span className="preview-fit-pill tone-muted">
                      Only sent if you approve
                    </span>
                  </div>

                  <div className="preview-email-body">
                    <p>{scenario.emailDraft.body}</p>
                  </div>

                  <div className="preview-email-foot">
                    <span>
                      Uses only your confirmed skills — no made-up claims
                    </span>
                    <span className="preview-ghost-action">
                      Edit &amp; copy draft <ExternalLink size={12} />
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="preview-foot">
              <FileText size={13} />
              <span>Sample preview · Paste a real LinkedIn link inside KOKOMI to run your own check</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
