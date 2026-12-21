import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, FileSearch, Link2, Mail, Users } from "lucide-react";
import { KokomiWordmark } from "@/components/brand/kokomi-logo";
import { WorkflowPreview } from "@/components/landing/workflow-preview";
import "./landing.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "KOKOMI — Job research and outreach workspace",
  description: "Review LinkedIn job postings, find publicly available hiring contacts, and prepare outreach in KOKOMI.",
};

const steps = [
  { icon: Link2, title: "Paste a job link", text: "Start with a LinkedIn vacancy URL. KOKOMI looks for the posting and checks public employer sources when needed." },
  { icon: FileSearch, title: "Review the role", text: "See the available job details, requirements and how they compare with your confirmed profile." },
  { icon: Users, title: "Find a contact", text: "Review relevant recruiters and company contacts, with source and confidence labels where available." },
  { icon: Mail, title: "Prepare your email", text: "Draft an introduction using the role and your profile. Review and edit it before sharing." },
];

export default function LandingPage() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-container landing-nav">
          <Link href="/" aria-label="KOKOMI home"><KokomiWordmark size="lg" /></Link>
          <nav aria-label="Main navigation" className="landing-nav-links">
            <a href="#workflow">How it works</a>
            <a href="#features">Features</a>
            <a href="#roadmap">Roadmap</a>
          </nav>
          <div className="landing-account-links">
            <Link href="/login">Sign in</Link>
            <Link className="landing-nav-cta" href="/assistant">Open workspace <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <div className="landing-eyebrow"><span /> Career workspace</div>
            <h1>From job link to outreach<span>.</span></h1>
            <p>Paste a LinkedIn job link to review the role, look for relevant hiring contacts, and prepare a personal outreach email.</p>
            <div className="landing-hero-actions">
              <Link href="/assistant" className="landing-primary">Try KOKOMI <ArrowRight size={18} /></Link>
              <a href="#preview" className="landing-secondary">Explore the preview <ArrowDown size={16} /></a>
            </div>
          </div>
          <div className="landing-container landing-preview-wrap"><WorkflowPreview /></div>
        </section>

        <section id="workflow" className="landing-workflow">
          <div className="landing-container">
            <div className="landing-section-heading">
              <div className="landing-eyebrow"><span /> The workflow</div>
              <h2>One link, four steps.</h2>
            </div>
            <div className="landing-steps">
              {steps.map(({ icon: Icon, title, text }, index) => (
                <article className="landing-step" key={title}>
                  <div className="landing-step-top"><span className="landing-step-icon"><Icon size={20} strokeWidth={1.7} /></span><span className="landing-step-number">0{index + 1}</span></div>
                  <h3>{title}</h3><p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="landing-container landing-features">
          <div>
            <div className="landing-eyebrow"><span /> In the workspace</div>
            <h2>Keep your search in one place.</h2>
          </div>
          <div className="landing-feature-list">
            <p><strong>Candidate profile</strong> Save and confirm your experience, skills and education for job comparisons.</p>
            <p><strong>Career assistant</strong> Ask follow-up questions about a role, draft outreach, or prepare for an interview.</p>
            <p><strong>Application tracking</strong> Save opportunities and keep track of your applications.</p>
          </div>
        </section>

        <section id="roadmap" className="landing-roadmap">
          <div className="landing-container landing-roadmap-inner">
            <div>
              <div className="landing-eyebrow"><span /> On the roadmap</div>
              <h2>More to come.</h2>
              <p>These features are still being explored or integrated.</p>
            </div>
            <div className="landing-roadmap-list">
              <article><span>Planned</span><h3>Gmail sending</h3><p>Send reviewed outreach drafts from a connected Gmail account.</p></article>
              <article><span>Access pending</span><h3>Reddit discovery</h3><p>Explore relevant hiring discussions once approved API access is available.</p></article>
            </div>
          </div>
        </section>

        <section className="landing-container landing-bottom">
          <div><h2>Ready to explore a role?</h2><p>Open the workspace and paste a job link.</p></div>
          <Link href="/assistant" className="landing-primary">Open KOKOMI <ArrowRight size={18} /></Link>
        </section>
      </main>

      <footer className="landing-footer landing-container">
        <KokomiWordmark size="sm" />
        <a href="https://github.com/piyushht2003/kokomi" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={15} /></a>
      </footer>
    </div>
  );
}
