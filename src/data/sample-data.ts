import type {
  ApplicationItem,
  CandidateProfile,
  JobListing,
  OutreachDraft,
  RecruiterContact,
  WorkspaceSettings,
} from "@/types/kokomi";

export const IS_SAMPLE_WORKSPACE = true;

export const EMPTY_CANDIDATE_PROFILE: CandidateProfile = {
  id: "default",
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  currentLocation: "",
  portfolioUrl: "",
  githubUrl: "",
  linkedinUrl: "",
  yearsExperience: null,
  identifiesAsFresher: null,
  experienceConfirmed: false,
  summary: "",
  personalSource: "manual",
  personalConfirmed: false,
  reviewedAt: null,
  activeResume: null,
  skills: [],
  education: [],
  experience: [],
  projects: [],
  jobPreferences: {
    preferredTitles: [],
    preferredLocations: [],
    workModes: [],
    experienceLevel: "",
    employmentTypes: [],
    minExpectedSalary: null,
    salaryCurrency: "USD",
    confirmed: false,
  },
};

export const INITIAL_RECRUITERS: RecruiterContact[] = [
  {
    id: "rec-1",
    name: "Elena Rostova",
    role: "Head of Talent",
    company: "Vellum Labs",
    email: "elena@vellumlabs.ai",
    profileUrl: "https://linkedin.com/in/elena-rostova-talent",
    source: "Ashby Careers Page",
    verificationStatus: "verified_public",
    lastVerified: "2026-12-08",
    notes: "Prefers short product-focused notes with one shipped link.",
  },
  {
    id: "rec-2",
    name: "Marcus Chen",
    role: "Staff Engineering Manager",
    company: "Northstar Systems",
    email: "mchen@northstarsys.io",
    profileUrl: "https://github.com/mchen-ns",
    source: "GitHub Org Profile",
    verificationStatus: "verified_public",
    lastVerified: "2026-12-06",
    notes: "Hiring directly for the Workbench UI team.",
  },
  {
    id: "rec-3",
    name: "Sora Takahashi",
    role: "Technical Recruiter",
    company: "Cairn Data",
    email: "sora@cairndata.co",
    profileUrl: "https://linkedin.com/in/sora-takahashi",
    source: "Company Team Directory",
    verificationStatus: "verified_public",
    lastVerified: "2026-12-05",
  },
  {
    id: "rec-4",
    name: "Devon Brooks",
    role: "Founding Designer & Hiring Lead",
    company: "Loomwork",
    email: "devon@loomwork.dev",
    profileUrl: "https://loomwork.dev/about",
    source: "Company About Page",
    verificationStatus: "verified_public",
    lastVerified: "2026-12-09",
  },
  {
    id: "rec-5",
    name: "Nadia Patel",
    role: "Recruiting Operations",
    company: "Marrow Compute",
    email: "careers@marrowcompute.com",
    profileUrl: "https://marrowcompute.com/careers",
    source: "Greenhouse Job Footer",
    verificationStatus: "needs_review",
    lastVerified: "2026-11-29",
    notes: "Shared recruiting inbox; confirm direct hiring manager before follow-up.",
  },
  {
    id: "rec-6",
    name: "Julian Park",
    role: "VP of Engineering",
    company: "Folio Cloud",
    email: "julian@foliocloud.app",
    profileUrl: "https://foliocloud.app/blog/hiring-2026",
    source: "Engineering Blog Post",
    verificationStatus: "verified_public",
    lastVerified: "2026-12-04",
  },
];

export const INITIAL_JOBS: JobListing[] = [
  {
    id: "job-1",
    title: "Senior Product Engineer, Workspace UI",
    company: "Vellum Labs",
    companyInitials: "VL",
    companyStage: "Series B · 68 employees",
    companySummary:
      "AI-native knowledge workspace helping product teams turn research notes into crisp specs.",
    location: "San Francisco, CA",
    workMode: "Hybrid",
    employmentType: "Full-time",
    salaryRange: "$185k – $220k",
    source: "Ashby",
    postedAt: "2026-12-08",
    postedDaysAgo: 2,
    summary:
      "Own the core editor, command bar, and AI review surfaces with high craft and keyboard-first ergonomics.",
    description: [
      "Vellum Labs is building calm, fast software for modern product teams. You will partner closely with design and ML engineers to shape how users review, edit, and trust AI-assisted workflows.",
      "We care deeply about tactile micro-interactions, clear typography, and predictable performance on large documents.",
    ],
    responsibilities: [
      "Architect reusable UI primitives and keyboard-driven workflows in React and Next.js.",
      "Collaborate directly with design on motion timing, accessibility, and design token governance.",
      "Design transparent UI patterns for AI-generated suggestions and explicit user confirmations.",
    ],
    requiredSkills: ["TypeScript", "React", "Next.js", "Design Systems", "Accessibility (WCAG)"],
    preferredSkills: ["Tailwind CSS", "Playwright"],
    recruiterId: "rec-1",
    matchHighlight: "Strong overlap with your Canvasflow design system and command-palette leadership.",
    url: "https://jobs.ashbyhq.com/vellum-labs/senior-product-engineer",
  },
  {
    id: "job-2",
    title: "Staff Frontend Engineer, Design Systems",
    company: "Loomwork",
    companyInitials: "LW",
    companyStage: "Series A · 32 employees",
    companySummary:
      "Local-first project planning and issue tracking software engineered for speed.",
    location: "Remote (US / Canada)",
    workMode: "Remote",
    employmentType: "Full-time",
    salaryRange: "$190k – $230k",
    source: "Company Site",
    postedAt: "2026-12-09",
    postedDaysAgo: 1,
    summary:
      "Lead component architecture, design token pipelines, and sub-50ms interaction budgets across web.",
    description: [
      "Loomwork treats UI responsiveness as a core feature. You will define our multi-surface design system and empower every feature team to ship consistent, accessible interfaces.",
    ],
    responsibilities: [
      "Evolve our TypeScript component library and automated WCAG compliance checks.",
      "Establish token synchronization between Figma and Tailwind CSS.",
      "Mentor frontend engineers through architecture RFCs and code reviews.",
    ],
    requiredSkills: ["TypeScript", "React", "Tailwind CSS", "Design Systems", "Accessibility (WCAG)"],
    preferredSkills: ["Figma Tokens", "Next.js"],
    recruiterId: "rec-4",
    matchHighlight: "Direct alignment with your MonoUI open-source work and WCAG focus.",
    url: "https://loomwork.dev/careers/staff-frontend",
  },
  {
    id: "job-3",
    title: "Frontend Infrastructure Engineer",
    company: "Northstar Systems",
    companyInitials: "NS",
    companyStage: "Series B · 110 employees",
    companySummary:
      "Observability and deployment workbench for distributed AI inference services.",
    location: "Seattle, WA",
    workMode: "Hybrid",
    employmentType: "Full-time",
    salaryRange: "$175k – $210k",
    source: "Greenhouse",
    postedAt: "2026-12-05",
    postedDaysAgo: 5,
    summary:
      "Build high-density data tables, live trace viewers, and fast query builders for developer teams.",
    description: [
      "Northstar Systems helps engineering orgs debug latency and reliability across complex pipelines. You'll own frontend performance, telemetry visualizations, and developer tooling.",
    ],
    responsibilities: [
      "Optimize virtualized tables and real-time log streaming interfaces.",
      "Maintain TypeScript client SDKs and GraphQL query caching layers.",
      "Expand end-to-end Playwright coverage across critical debugging flows.",
    ],
    requiredSkills: ["TypeScript", "React", "Next.js", "Node.js", "GraphQL"],
    preferredSkills: ["Playwright", "Rust"],
    recruiterId: "rec-2",
    matchHighlight: "Solid core stack fit; confirming GraphQL & Playwright boosts your score.",
    url: "https://boards.greenhouse.io/northstar/jobs/frontend-infra",
  },
  {
    id: "job-4",
    title: "Product Engineer — Growth & Onboarding",
    company: "Folio Cloud",
    companyInitials: "FC",
    companyStage: "Seed · 18 employees",
    companySummary:
      "Minimalist financial operations and invoicing platform for independent studios.",
    location: "New York, NY",
    workMode: "Remote",
    employmentType: "Full-time",
    salaryRange: "$165k – $195k",
    source: "YC Jobs",
    postedAt: "2026-12-06",
    postedDaysAgo: 4,
    summary:
      "Ship thoughtful onboarding flows, interactive calculators, and polished customer dashboards.",
    description: [
      "At Folio Cloud, product engineers own features end-to-end — from talking to customers and drafting lightweight specs to shipping clean React and PostgreSQL code.",
    ],
    responsibilities: [
      "Build friction-free onboarding, resume/profile import, and workspace setup experiences.",
      "Own full-stack API endpoints backed by PostgreSQL and Node.js.",
      "Run clean A/B UX improvements grounded in qualitative user feedback.",
    ],
    requiredSkills: ["TypeScript", "React", "Next.js", "PostgreSQL", "Node.js"],
    preferredSkills: ["Tailwind CSS", "Stripe API"],
    recruiterId: "rec-6",
    matchHighlight: "Strong full-stack match across Next.js, Node.js, and PostgreSQL.",
    url: "https://www.ycombinator.com/companies/folio-cloud/jobs",
  },
  {
    id: "job-5",
    title: "Full-Stack AI Application Engineer",
    company: "Cairn Data",
    companyInitials: "CD",
    companyStage: "Series A · 44 employees",
    companySummary:
      "Automated data extraction and verification layer for healthcare and operations teams.",
    location: "San Francisco, CA",
    workMode: "Hybrid",
    employmentType: "Full-time",
    salaryRange: "$170k – $205k",
    source: "Lever",
    postedAt: "2026-12-03",
    postedDaysAgo: 7,
    summary:
      "Design human-in-the-loop review queues and Python/TypeScript extraction pipelines.",
    description: [
      "Cairn Data pairs LLM extraction with deterministic verification. You will bridge the TypeScript frontend review interface with Python inference services.",
    ],
    responsibilities: [
      "Build side-by-side document diffing and confidence review workflows.",
      "Integrate structured extraction APIs written in Python and FastAPI.",
      "Improve review throughput and keyboard shortcuts for operations analysts.",
    ],
    requiredSkills: ["TypeScript", "React", "Python", "PostgreSQL", "Next.js"],
    preferredSkills: ["FastAPI", "Playwright"],
    recruiterId: "rec-3",
    matchHighlight: "Great product workflow fit from Latticework Labs; Python is a missing core skill.",
    url: "https://jobs.lever.co/cairndata/ai-app-engineer",
  },
  {
    id: "job-6",
    title: "Design Engineer (Contract)",
    company: "Marrow Compute",
    companyInitials: "MC",
    companyStage: "Series A · 25 employees",
    companySummary:
      "Developer cloud for reproducible GPU batch workloads and notebook environments.",
    location: "Remote",
    workMode: "Remote",
    employmentType: "Contract",
    salaryRange: "$110 – $135 / hr",
    source: "Greenhouse",
    postedAt: "2026-12-01",
    postedDaysAgo: 9,
    summary:
      "3-month engagement refreshing Marrow's console typography, navigation, and onboarding.",
    description: [
      "Partner with our product lead to unify Marrow's cloud console around clean monochrome aesthetics and clear cluster monitoring dashboards.",
    ],
    responsibilities: [
      "Audit current UI consistency and implement a streamlined Tailwind v4 token architecture.",
      "Deliver responsive console views across desktop and tablet breakpoints.",
    ],
    requiredSkills: ["TypeScript", "React", "Tailwind CSS", "Design Systems"],
    preferredSkills: ["Next.js", "WebGL"],
    recruiterId: "rec-5",
    matchHighlight: "High overlap with your design systems and responsive Tailwind expertise.",
    url: "https://boards.greenhouse.io/marrow/jobs/design-engineer-contract",
  },
];

export const INITIAL_APPLICATIONS: ApplicationItem[] = [
  {
    id: "app-1",
    jobId: "job-1",
    status: "Interview",
    appliedAt: "2026-12-03",
    followUpDate: "2026-12-11",
    followUpDone: false,
    notes: "Completed recruiter screen with Elena; portfolio walkthrough scheduled next.",
    history: [
      { id: "ev-1", date: "2026-12-03", label: "Applied via Ashby", note: "Included MonoUI case study" },
      { id: "ev-2", date: "2026-12-06", label: "Recruiter screen scheduled", note: "30m call with Elena Rostova" },
      { id: "ev-3", date: "2026-12-08", label: "Moved to Technical Portfolio Review" },
    ],
  },
  {
    id: "app-2",
    jobId: "job-3",
    status: "Applied",
    appliedAt: "2026-12-06",
    followUpDate: "2026-12-10",
    followUpDone: false,
    notes: "Submitted direct application; waiting on reply to warm note to Marcus.",
    history: [
      { id: "ev-4", date: "2026-12-06", label: "Applied on Greenhouse" },
    ],
  },
  {
    id: "app-3",
    jobId: "job-4",
    status: "Offer",
    appliedAt: "2026-11-22",
    followUpDate: "2026-12-13",
    followUpDone: false,
    notes: "Verbal offer received from Julian; reviewing equity & start date.",
    history: [
      { id: "ev-5", date: "2026-11-22", label: "Applied via YC Jobs" },
      { id: "ev-6", date: "2026-11-29", label: "Final founders conversation" },
      { id: "ev-7", date: "2026-12-07", label: "Offer extended", note: "$185k base + 0.35% equity" },
    ],
  },
  {
    id: "app-4",
    jobId: "job-5",
    status: "Rejected",
    appliedAt: "2026-11-18",
    followUpDate: "2026-11-28",
    followUpDone: true,
    notes: "Team needed deeper production Python/FastAPI background for this cycle.",
    history: [
      { id: "ev-8", date: "2026-11-18", label: "Applied via Lever" },
      { id: "ev-9", date: "2026-11-26", label: "Status updated to Closed — Role requirements" },
    ],
  },
];

export const INITIAL_SAVED_JOB_IDS: string[] = ["job-1", "job-2", "job-6"];

export const INITIAL_OUTREACH: OutreachDraft[] = [
  {
    id: "out-1",
    jobId: "job-2",
    recruiterId: "rec-4",
    recipientEmail: "",
    recipientName: "",
    subject: "Staff Frontend Engineer, Design Systems — Application",
    body: `Hi Devon,

I noticed Loomwork is looking for a Staff Frontend Engineer to lead Design Systems.

Your focus on sub-50ms interaction budgets and WCAG rigor resonates strongly with my frontend architecture experience. I would love to share a quick walkthrough if you're meeting candidates this week.

Best regards`,
    tone: "concise",
    approved: false,
    status: "draft",
    updatedAt: "2026-12-09",
  },
  {
    id: "out-2",
    jobId: "job-3",
    recruiterId: "rec-2",
    recipientEmail: "",
    recipientName: "",
    subject: "Frontend Infrastructure Engineer at Northstar Systems",
    body: `Hi Marcus,

I recently applied for the Frontend Infrastructure Engineer role on the Workbench UI team and wanted to introduce myself directly.

I'd welcome the chance to chat briefly about how your team approaches trace table performance and developer tooling.

Best regards`,
    tone: "technical",
    approved: false,
    status: "draft",
    updatedAt: "2026-12-09",
  },
  {
    id: "out-3",
    jobId: "job-1",
    recruiterId: "rec-1",
    recipientEmail: "",
    recipientName: "",
    subject: "Thank you + notes ahead of Vellum Labs portfolio review",
    body: `Hi Elena,

Thanks again for the thoughtful conversation earlier this week! Ahead of the portfolio review, I wanted to follow up with the notes we discussed.

Looking forward to Thursday.

Best regards`,
    tone: "warm",
    approved: false,
    status: "draft",
    updatedAt: "2026-12-08",
  },
];

export const INITIAL_SETTINGS: WorkspaceSettings = {
  theme: "light",
  defaultFollowUpDays: 5,
  emailSignature: "Best regards",
  showAiSuggestions: true,
};
