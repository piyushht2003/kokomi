"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BriefcaseBusiness,
  Check,
  FileText,
  Home,
  Layers,
  Mail,
  Moon,
  Search,
  Sun,
  Users,
} from "lucide-react";
import { KokomiMark, KokomiWordmark } from "@/components/brand/kokomi-logo";
import { useKokomiTheme } from "@/lib/theme";

export function SakuraLandingNav({ isAuthenticated }: { isAuthenticated: boolean | null }) {
  const [scrolled, setScrolled] = useState(false);
  const { isDark, toggleTheme } = useKokomiTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`sk-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="sk-container sk-nav">
        <Link href="/" className="sk-brand" aria-label="kokomi. home">
          <KokomiWordmark size="md" />
        </Link>

        <nav className="sk-nav-links" aria-label="Primary navigation">
          <a href="#top" className="is-current">
            Home
          </a>
          <a href="#showcase">Showcase</a>
          <a href="#features">Features</a>
          <Link href="/discover">Discover</Link>
          <Link href="/resume">Resume</Link>
        </nav>

        <div className="sk-nav-actions">
          {isAuthenticated !== null && !isAuthenticated && <Link href="/login" className="sk-nav-signin">Sign in</Link>}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Light mode" : "Dark mode"}
            className="sk-theme-btn"
          >
            {isDark ? <Sun size={15} strokeWidth={1.85} /> : <Moon size={15} strokeWidth={1.85} />}
          </button>
          {isAuthenticated !== null && (
            <Link href={isAuthenticated ? "/assistant" : "/signup"} className="sk-pill-btn sk-nav-cta">
              <span className="sk-nav-cta-label">{isAuthenticated ? "Open KOKOMI" : "Create account"}</span>
              <span className="sk-nav-cta-mobile-label">{isAuthenticated ? "Open" : "Sign up"}</span>
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

const PREVIEW_TABS = [
  { id: "jobs", label: "Job Check" },
  { id: "contacts", label: "Contacts" },
  { id: "draft", label: "Email Draft" },
] as const;

type PreviewTabId = (typeof PREVIEW_TABS)[number]["id"];

export function SakuraWorkspaceMockup() {
  const [tab, setTab] = useState<PreviewTabId>("jobs");

  return (
    <div className="sk-mockup-wrap">
      <div className="sk-mockup-window">
        <aside className="sk-mockup-rail" aria-hidden="true">
          <KokomiWordmark size="sm" />
          <div className="sk-mockup-nav">
            <span className={tab === "jobs" ? "is-active" : ""}>
              <Home size={13} /> Home
            </span>
            <span>
              <Search size={13} /> Find Jobs
            </span>
            <span>
              <Layers size={13} /> Applications
            </span>
            <span>
              <FileText size={13} /> Resume
            </span>
            <span className={tab === "contacts" ? "is-active" : ""}>
              <Users size={13} /> Contacts
            </span>
            <span className={tab === "draft" ? "is-active" : ""}>
              <Mail size={13} /> Outreach
            </span>
          </div>
        </aside>

        <div className="sk-mockup-main">
          <div className="sk-mockup-top">
            <div className="sk-mockup-search">
              <Search size={12} />
              <span>linkedin.com/jobs/view/...</span>
            </div>
            <div className="sk-mockup-tabs" role="tablist" aria-label="Workspace preview tabs">
              {PREVIEW_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={tab === item.id ? "is-active" : ""}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div key={tab} className="sk-mockup-body sk-fade-in">
            {tab === "jobs" && (
              <>
                <div className="sk-mockup-stats">
                  <div className="sk-stat-card is-primary">
                    <div className="sk-stat-copy">
                      <span className="sk-stat-label">Profile alignment</span>
                      <div className="sk-stat-value">
                        <strong>Strong fit</strong>
                        <small>Verified link</small>
                      </div>
                      <div className="sk-stat-bar">
                        <span />
                      </div>
                    </div>
                    <div className="sk-stat-blossom" aria-hidden="true">
                      <KokomiMark size={40} tone="sakura" />
                    </div>
                  </div>

                  <div className="sk-stat-card">
                    <div className="sk-stat-copy">
                      <span className="sk-stat-label">Skills confirmed</span>
                      <div className="sk-stat-value">
                        <strong>React · TS</strong>
                        <small>Sample data</small>
                      </div>
                    </div>
                    <div className="sk-stat-icon" aria-hidden="true">
                      <BriefcaseBusiness size={18} />
                    </div>
                  </div>
                </div>

                <div className="sk-mockup-list-head">
                  <span>Sample role check</span>
                  <span>Preview</span>
                </div>

                <div className="sk-mockup-jobs">
                  <div className="sk-mini-job">
                    <div>
                      <strong>Frontend Engineer</strong>
                      <small>Vellum Labs · Bengaluru</small>
                    </div>
                    <span className="sk-mini-badge">Verified</span>
                  </div>
                  <div className="sk-mini-job">
                    <div>
                      <strong>Software Engineer I</strong>
                      <small>FinEdge India · Remote</small>
                    </div>
                    <span className="sk-mini-badge is-soft">
                      <Bookmark size={10} /> Saved
                    </span>
                  </div>
                </div>
              </>
            )}

            {tab === "contacts" && (
              <div className="sk-mockup-panel">
                <div className="sk-panel-row">
                  <div>
                    <span className="sk-stat-label">Hiring contact</span>
                    <strong className="sk-panel-title">Ananya Verma</strong>
                    <small>Technical Recruiter · Vellum Labs</small>
                  </div>
                  <span className="sk-mini-badge">Public source</span>
                </div>
                <div className="sk-panel-box">
                  <code>ananya.verma@vellum.example</code>
                  <small>Listed publicly on official careers page</small>
                </div>
                <ul className="sk-panel-checks">
                  <li>
                    <Check size={13} /> Official company domain matches listing
                  </li>
                  <li>
                    <Check size={13} /> No recruitment-fee flags found
                  </li>
                </ul>
              </div>
            )}

            {tab === "draft" && (
              <div className="sk-mockup-panel">
                <div className="sk-panel-row">
                  <div>
                    <span className="sk-stat-label">Email draft</span>
                    <strong className="sk-panel-title">Frontend Engineer role</strong>
                    <small>To: ananya.verma@vellum.example</small>
                  </div>
                  <span className="sk-mini-badge is-soft">Needs approval</span>
                </div>
                <div className="sk-panel-box">
                  <p>
                    Hi Ananya, I noticed the Frontend Engineer opening at Vellum Labs. I build web apps with React, TypeScript, and Next.js in Bengaluru and would love to share my resume.
                  </p>
                </div>
                <div className="sk-panel-foot">
                  Uses only confirmed skills · Never auto-sent
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
