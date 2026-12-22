import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Layers,
  Link2,
  Mail,
  MessageSquare,
  Radar,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { KokomiWordmark } from "@/components/brand/kokomi-logo";
import { SakuraDecor } from "@/components/brand/sakura-decor";
import {
  SakuraLandingNav,
  SakuraWorkspaceMockup,
} from "@/components/landing/landing-chrome";
import { AuthenticatedLandingNav } from "@/components/landing/authenticated-landing-nav";
import "./landing.css";

export const metadata: Metadata = {
  title: "kokomi. — Check jobs, find contacts, write better emails",
  description:
    "Paste a LinkedIn job link to check if the role is real, see how your skills match, find public hiring contacts, and prepare a clean email.",
};

const HERO_PILLARS = [
  { label: "Job Link Checks", icon: Search, href: "/assistant" },
  { label: "Resume Parser", icon: FileText, href: "/resume" },
  { label: "Fresher Radar", icon: Radar, href: "/discover" },
  { label: "Public Contacts", icon: Users, href: "/contacts" },
  { label: "Application Tracker", icon: Layers, href: "/applications" },
] as const;

const FEATURE_CARDS = [
  {
    title: "Job Link Checker",
    text: "Check if a LinkedIn role and apply link are real.",
    icon: Link2,
    href: "/assistant",
  },
  {
    title: "Resume Analyzer",
    text: "Parse your PDF and confirm your real skills.",
    icon: FileText,
    href: "/resume",
  },
  {
    title: "Fresher Radar",
    text: "Track Indian graduate drives and career portals.",
    icon: Radar,
    href: "/discover",
  },
  {
    title: "Recruiter Contacts",
    text: "See public hiring contacts with their source.",
    icon: Users,
    href: "/contacts",
  },
  {
    title: "Email Outreach",
    text: "Draft short tailored emails you review first.",
    icon: Mail,
    href: "/outreach",
  },
  {
    title: "Application Tracker",
    text: "Save roles, deadlines, and follow-up dates.",
    icon: ShieldCheck,
    href: "/applications",
  },
] as const;

export default function LandingPage() {
  return (
    <div id="top" className="sk-page">
      <SakuraDecor landing />
      <Suspense fallback={<SakuraLandingNav isAuthenticated={null} />}>
        <AuthenticatedLandingNav />
      </Suspense>

      <main>
        {/* Career intelligence hero */}
        <section className="sk-hero">
          <div className="sk-container sk-hero-inner">
            <div className="sk-hero-copy">
              <Link href="/assistant" className="sk-eyebrow">
                <MessageSquare size={13} />
                <span>Job research, made easier</span>
                <ArrowRight size={11} />
              </Link>

              <h1 className="sk-hero-title">
                Go from job post
                <br />
                to first email.
              </h1>

              <p className="sk-hero-subtitle">
                Review the role, find public hiring contacts, and draft an introduction you can edit. Start with a LinkedIn job link.
              </p>

              <div className="sk-hero-actions">
                <Link href="/login?callbackUrl=%2Fassistant" className="sk-pill-btn">
                  <span>Try KOKOMI</span>
                  <ArrowRight size={15} />
                </Link>
                <a href="#showcase" className="sk-pill-ghost">
                  <span>See how it works</span>
                </a>
              </div>
            </div>
          </div>

          {/* Floating Frosted 5-Item Feature Strip */}
          <div className="sk-container sk-strip-wrap">
            <nav className="sk-feature-strip" aria-label="Workspace tools">
              {HERO_PILLARS.map(({ label, icon: Icon, href }) => (
                <Link key={label} href={href} className="sk-strip-item">
                  <span className="sk-strip-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={1.7} />
                  </span>
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </section>

        {/* Showcase Split — Angled Floating Workspace Preview */}
        <section id="showcase" className="sk-showcase">
          <div className="sk-container sk-showcase-grid">
            <div className="sk-showcase-copy">
              <span className="sk-kicker">A BETTER WAY TO START</span>
              <h2 className="sk-section-title">
                Start with the job.
                <br />
                Know what to do next.
              </h2>
              <p className="sk-section-text">
                Check public job details, compare the role with your profile, and keep your next steps together.
              </p>
              <Link href="/discover" className="sk-pill-btn">
                <span>Explore jobs</span>
                <ArrowRight size={15} />
              </Link>
            </div>

            <SakuraWorkspaceMockup />
          </div>
        </section>

        {/* Soft Blush Features Split Grid */}
        <section id="features" className="sk-features">
          <div className="sk-container sk-features-grid">
            <div className="sk-features-copy">
              <span className="sk-kicker">YOUR SEARCH, IN ONE PLACE</span>
              <h2 className="sk-section-title">
                Less tab hopping.
                <br />
                More follow-through.
              </h2>
              <p className="sk-section-text">
                Keep your resume, role checks, contact leads, email drafts, and applications close at hand.
              </p>
              <Link href="/resume" className="sk-pill-btn">
                <span>Set up your profile</span>
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="sk-card-grid">
              {FEATURE_CARDS.map(({ title, text, icon: Icon, href }) => (
                <Link key={title} href={href} className="sk-feature-card">
                  <div className="sk-card-top">
                    <span className="sk-card-icon" aria-hidden="true">
                      <Icon size={17} strokeWidth={1.75} />
                    </span>
                    <ArrowUpRight size={14} className="sk-card-arrow" />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Closing prompt */}
        <section className="sk-banner">
          <div className="sk-container sk-banner-inner">
            <div>
              <h2>Have a role in mind?</h2>
              <p>Paste the job link and see what KOKOMI can find.</p>
            </div>
            <Link href="/login?callbackUrl=%2Fassistant" className="sk-pill-light">
              <span>Open KOKOMI</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="sk-footer">
        <div className="sk-container sk-footer-inner">
          <div className="sk-footer-brand">
            <KokomiWordmark size="md" tone="auto" />
            <p>Job research and outreach in one workspace.</p>
          </div>

          <nav className="sk-footer-links" aria-label="Footer navigation">
            <a href="#top">Home</a>
            <a href="#features">Features</a>
            <Link href="/assistant">Assistant</Link>
            <Link href="/discover">Discover</Link>
            <Link href="/resume">Resume</Link>
            <Link href="/applications">Applications</Link>
          </nav>

          <a
            href="https://github.com/piyushht2003/kokomi"
            target="_blank"
            rel="noreferrer"
            className="sk-footer-github"
          >
            GitHub <ArrowUpRight size={14} />
          </a>
        </div>
      </footer>
    </div>
  );
}
