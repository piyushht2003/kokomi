"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  FileSearch,
  Link2,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import { KokomiWordmark } from "@/components/brand/kokomi-logo";
import { useKokomiTheme } from "@/lib/theme";

export function LandingNavBar() {
  const [scrolled, setScrolled] = useState(false);
  const { isDark, toggleTheme } = useKokomiTheme();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`landing-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="landing-container landing-nav">
        <Link href="/" aria-label="KOKOMI home" className="landing-brand-link">
          <KokomiWordmark size="lg" />
        </Link>

        <nav aria-label="Main navigation" className="landing-nav-links">
          <a href="#workflow">
            <span>01</span> How it works
          </a>
          <a href="#principles">
            <span>02</span> Why KOKOMI
          </a>
          <a href="#capabilities">
            <span>03</span> Workspace
          </a>
        </nav>

        <div className="landing-account-links">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Light theme" : "Dark theme"}
            className="landing-theme-toggle"
          >
            {isDark ? <Sun size={15} strokeWidth={1.85} /> : <Moon size={15} strokeWidth={1.85} />}
          </button>
          <Link href="/login" className="landing-signin-link">
            Sign in
          </Link>
          <Link className="landing-nav-cta kinetic-btn" href="/assistant">
            <span>Open workspace</span>
            <span className="kinetic-arrow" aria-hidden="true">
              <ArrowUpRight size={15} className="arrow-primary" />
              <ArrowUpRight size={15} className="arrow-clone" />
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function LandingAtmosphere() {
  return (
    <div className="landing-atmosphere" aria-hidden="true">
      <div className="landing-architectural-grid" />

      {[
        { id: 1, left: "10%", dur: "25s", delay: "-4s", size: 12, op: 0.42 },
        { id: 2, left: "84%", dur: "23s", delay: "-9s", size: 12, op: 0.44 },
        { id: 3, left: "93%", dur: "28s", delay: "-16s", size: 10, op: 0.34 },
      ].map((p) => (
        <span
          key={p.id}
          className="sakura-petal landing-petal"
          style={{
            left: p.left,
            opacity: p.op,
            animationDuration: p.dur,
            animationDelay: p.delay,
          }}
        >
          <svg width={p.size} height={p.size} viewBox="0 0 16 16" fill="none">
            <path
              d="M8 1.5 C10.8 2.2, 13 5.2, 12.2 8.8 C11.4 12.1, 8.6 14.5, 6.2 13.6 C3.8 12.7, 3.2 9.4, 4.4 6.2 C5.2 4.1, 6.6 2.8, 8 1.5 Z"
              fill="#E27B9B"
            />
          </svg>
        </span>
      ))}
    </div>
  );
}

export function HeroBlossomCorner() {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = 0;
    const syncParallax = () => {
      rafId = 0;
      const el = ref.current;
      if (!el) return;
      const y = Math.min(window.scrollY, 640);
      el.style.setProperty("--parallax-y", `${(y * 0.12).toFixed(1)}px`);
      el.style.setProperty("--parallax-rot", `${(y * 0.014).toFixed(2)}deg`);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncParallax);
    };

    syncParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <svg ref={ref} viewBox="0 0 260 190" fill="none" className="landing-branch-top" aria-hidden="true">
      <defs>
        <radialGradient id="landSakuraGrad" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FDE5EC" />
          <stop offset="58%" stopColor="#F39EB7" />
          <stop offset="100%" stopColor="#C9597D" />
        </radialGradient>
        <g id="landBlossom">
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d="M0 -2.6 C-6 -7 -7.8 -15.5 -4.2 -19.8 C-2.5 -21.4 -0.9 -20 0 -17.6 C0.9 -20 2.5 -21.4 4.2 -19.8 C7.8 -15.5 6 -7 0 -2.6 Z"
              fill="url(#landSakuraGrad)"
            />
          ))}
          <circle cx="0" cy="0" r="2.2" fill="#E87591" opacity="0.72" />
        </g>
      </defs>
      <path
        d="M270 12 C215 36, 165 44, 118 24 C95 14, 76 18, 56 30"
        stroke="#6A4548"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.28"
      />
      <path
        d="M190 36 C168 62, 142 84, 112 96"
        stroke="#6A4548"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.22"
      />
      <use href="#landBlossom" transform="translate(218 26) scale(0.95) rotate(-14)" />
      <use href="#landBlossom" transform="translate(158 38) scale(0.82) rotate(18)" />
      <use href="#landBlossom" transform="translate(110 24) scale(0.68) rotate(8)" />
      <use href="#landBlossom" transform="translate(132 82) scale(0.6) rotate(-25)" />
    </svg>
  );
}

export function HeroStageFrame({ children }: { children: React.ReactNode }) {
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = 0;
    const syncStage = () => {
      rafId = 0;
      const el = frameRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = 1 - Math.max(0, Math.min(1, (rect.top - vh * 0.22) / (vh * 0.55)));
      el.style.setProperty("--stage-progress", raw.toFixed(3));
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncStage);
    };

    syncStage();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={frameRef} className="hero-stage-perspective">
      <div className="hero-stage-plane">{children}</div>
    </div>
  );
}

export function RevealBlock({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.02, rootMargin: "0px 0px -16px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`editorial-reveal ${shown ? "is-visible" : ""} ${className}`}
      style={{ "--reveal-delay": `${delay}ms` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

interface StoryStep {
  num: string;
  title: string;
  summary: string;
  detail: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  dossierLabel: string;
  dossierHeading: string;
  dossierLines: Array<{ key: string; val: string; highlight?: boolean }>;
}

const STORY_STEPS: StoryStep[] = [
  {
    num: "01",
    title: "Drop in a LinkedIn link.",
    summary:
      "Paste the job link and KOKOMI pulls the public role info without trying to get around login walls or CAPTCHAs.",
    detail:
      "If LinkedIn hides parts of the post, you can paste the job description or upload a screenshot right inside chat.",
    icon: Link2,
    dossierLabel: "Step 01 · Read the job",
    dossierHeading: "Job Link & Text Check",
    dossierLines: [
      { key: "Job link", val: "linkedin.com/jobs/view/..." },
      { key: "How it reads", val: "Public post details or pasted description", highlight: true },
      { key: "Login walls", val: "Respected — asks you instead of scraping" },
    ],
  },
  {
    num: "02",
    title: "Check if the company and link are real.",
    summary:
      "Scammers love copying well-known company names. KOKOMI checks whether the apply button actually leads to the real company or ATS page.",
    detail:
      "Every post is marked as Verified, Needs a closer look, or Flagged so unsafe links stay out of your way.",
    icon: ShieldCheck,
    dossierLabel: "Step 02 · Check legitimacy",
    dossierHeading: "Company & Domain Audit",
    dossierLines: [
      { key: "Apply link", val: "Checked against the official careers site", highlight: true },
      { key: "Red flags", val: "Scans for fee demands and fake domains" },
      { key: "Result", val: "Marked Verified, Review, or Flagged" },
    ],
  },
  {
    num: "03",
    title: "Compare with your actual skills.",
    summary:
      "Upload your PDF resume once and confirm what you know — Beginner, Intermediate, or Advanced — separately from raw extracted text.",
    detail:
      "You get a clear look at matching skills, missing ones, and whether your Indian city preference or graduation year fits.",
    icon: FileSearch,
    dossierLabel: "Step 03 · Check your fit",
    dossierHeading: "Resume Match Breakdown",
    dossierLines: [
      { key: "Based on", val: "Skills and levels you confirmed", highlight: true },
      { key: "Fit summary", val: "Shows exact matches and what you're missing" },
      { key: "Location", val: "Indian cities first, or remote open to India" },
    ],
  },
  {
    num: "04",
    title: "Find hiring contacts and write your email.",
    summary:
      "KOKOMI checks public pages for relevant recruiters and clearly tells you where an email came from — or says straight up if none is listed.",
    detail:
      "When you ask for a draft, it only uses your real experience and waits for you to review, edit, and copy before anything gets sent.",
    icon: UserCheck,
    dossierLabel: "Step 04 · Contact & email",
    dossierHeading: "Public Contacts & Drafts",
    dossierLines: [
      { key: "Email labels", val: "From public page / Unconfirmed / None found", highlight: true },
      { key: "No guessing", val: "Never invents emails or fake resume claims" },
      { key: "Your call", val: "You edit and confirm every email first" },
    ],
  },
];

export function StickyInvestigationStory() {
  const [activeIndex, setActiveIndex] = useState(0);
  const stepRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    const elements = stepRefs.current.filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-story-idx"));
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0.1 }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const current = STORY_STEPS[activeIndex] ?? STORY_STEPS[0];
  const CurrentIcon = current.icon;

  return (
    <section id="workflow" className="story-section">
      <div className="landing-container story-layout">
        <div className="story-sticky-col">
          <div className="landing-eyebrow">
            <span />
            How it works
          </div>
          <h2 className="story-heading">Four quick checks on every role.</h2>

          <div className="story-dossier" aria-live="polite">
            <div className="story-dossier-head">
              <span className="story-dossier-icon">
                <CurrentIcon size={17} strokeWidth={1.8} />
              </span>
              <span className="font-mono story-dossier-stage">{current.dossierLabel}</span>
            </div>

            <div key={current.num} className="story-dossier-body preview-panel-enter">
              <h3>{current.dossierHeading}</h3>
              <dl className="story-dl">
                {current.dossierLines.map((row) => (
                  <div key={row.key} className="story-dl-row">
                    <dt className="font-mono">{row.key}</dt>
                    <dd className={row.highlight ? "is-accent" : ""}>{row.val}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="story-progress-bar" aria-label="Walkthrough steps">
              {STORY_STEPS.map((st, idx) => (
                <button
                  key={st.num}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    stepRefs.current[idx]?.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    });
                  }}
                  className={`story-progress-chip ${idx === activeIndex ? "is-active" : ""}`}
                >
                  <span className="font-mono">{st.num}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="story-chapters">
          {STORY_STEPS.map((st, idx) => {
            const active = idx === activeIndex;
            const StepIcon = st.icon;
            return (
              <article
                key={st.num}
                data-story-idx={idx}
                ref={(el) => {
                  stepRefs.current[idx] = el;
                }}
                onClick={() => setActiveIndex(idx)}
                className={`story-chapter ${active ? "is-active" : ""}`}
              >
                <div className="story-chapter-meta">
                  <span className="font-mono story-chapter-num">{st.num}</span>
                  <span className="story-chapter-icon">
                    <StepIcon size={16} strokeWidth={1.75} />
                  </span>
                </div>
                <h3>{st.title}</h3>
                <p>{st.summary}</p>
                <p className="story-chapter-sub">{st.detail}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Soft blush-pink showcase section highlighting KOKOMI's honest boundaries
 * in the signature cream + cherry-blossom palette.
 */
export function PhilosophySpotlightGrid() {
  const [skillView, setSkillView] = useState<"extracted" | "confirmed">("confirmed");

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
    card.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
  };

  return (
    <section id="principles" className="manifesto-section">
      <div className="landing-container">
        <RevealBlock className="manifesto-header">
          <div className="manifesto-eyebrow">
            <span />
            Why KOKOMI helps
          </div>
          <h2>
            Less guesswork.
            <span> Only real leads.</span>
          </h2>
          <p>
            Most job portals bury you in random posts or guess recruiter emails. KOKOMI keeps things clean, honest, and under your control.
          </p>
        </RevealBlock>

        <div className="manifesto-grid">
          <article className="manifesto-card" onPointerMove={handlePointerMove}>
            <div className="manifesto-card-kicker font-mono">01 · CONTACTS</div>
            <h3>No made-up emails</h3>
            <p>
              Guessing someone’s inbox hurts your chances. KOKOMI shows you whether an email came from a public page, is unconfirmed, or wasn’t found.
            </p>
            <div className="manifesto-pill-stack">
              <span className="m-pill is-verified">
                <Check size={12} /> From public page
              </span>
              <span className="m-pill is-unconfirmed">Unconfirmed</span>
              <span className="m-pill is-unavailable">None found</span>
            </div>
          </article>

          <article className="manifesto-card" onPointerMove={handlePointerMove}>
            <div className="manifesto-card-kicker font-mono">02 · RESUME</div>
            <h3>Only skills you confirm</h3>
            <p>
              Reading your PDF is just the starting draft. You review the extracted details and pick your real skill level before matching runs.
            </p>
            <div className="manifesto-toggle-wrap">
              <div className="manifesto-toggle" role="group" aria-label="Skill state preview">
                <button
                  type="button"
                  aria-pressed={skillView === "extracted"}
                  onClick={() => setSkillView("extracted")}
                >
                  Auto-parsed
                </button>
                <button
                  type="button"
                  aria-pressed={skillView === "confirmed"}
                  onClick={() => setSkillView("confirmed")}
                >
                  Confirmed
                </button>
              </div>
              <div className="manifesto-skill-preview font-mono">
                {skillView === "extracted" ? (
                  <span>
                    <Clock size={12} /> TypeScript · Extracted (needs your review)
                  </span>
                ) : (
                  <span className="is-confirmed">
                    <Check size={12} /> TypeScript · Intermediate (confirmed)
                  </span>
                )}
              </div>
            </div>
          </article>

          <article className="manifesto-card" onPointerMove={handlePointerMove}>
            <div className="manifesto-card-kicker font-mono">03 · CONTROL</div>
            <h3>You decide what gets sent</h3>
            <p>
              Job filters stay focused on your Indian cities and remote-India roles, and email drafts always wait for your okay first.
            </p>
            <div className="manifesto-approval-strip">
              <Mail size={14} />
              <span>Draft ready · waits for your approval</span>
              <ArrowRight size={13} />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
