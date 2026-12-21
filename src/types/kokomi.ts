export type EmploymentType = "Full-time" | "Contract" | "Part-time";
export type WorkMode = "Remote" | "Hybrid" | "On-site";
export type JobSource =
  | "Ashby"
  | "Greenhouse"
  | "Lever"
  | "Company Site"
  | "YC Jobs";

export type ApplicationStatus =
  | "Applied"
  | "Interview"
  | "Offer"
  | "Rejected";

export type VerificationStatus =
  | "verified_public"
  | "needs_review"
  | "unverified";

export type EmailTone = "concise" | "warm" | "technical";
export type ThemeMode = "light" | "dark" | "system";

export type SkillCategory =
  | "programming_language"
  | "framework"
  | "library"
  | "database"
  | "developer_tool"
  | "other";

export type SkillProficiency = "Beginner" | "Intermediate" | "Advanced";

export type ExperienceLevelPreference =
  | ""
  | "Entry"
  | "Mid"
  | "Senior"
  | "Staff+";

export type ParserProvider = "gemini" | "openai" | "heuristic-local";

export interface ResumeDocumentMeta {
  id: string;
  originalName: string;
  sizeBytes: number;
  pageCount: number;
  extractionStatus: string;
  parserProvider: ParserProvider;
  aiConfigured: boolean;
  uploadedAt: string;
}

export interface SkillItem {
  id: string;
  name: string;
  category: SkillCategory;
  proficiency: SkillProficiency | null;
  confirmed: boolean;
  source: "manual" | "ai_extracted";
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  graduationYear: string;
  gradeOrCgpa: string;
  confirmed: boolean;
  source: "manual" | "ai_extracted";
}

export interface ExperienceItem {
  id: string;
  company: string;
  jobTitle: string;
  employmentType: string;
  duration: string;
  responsibilities: string[];
  confirmed: boolean;
  source: "manual" | "ai_extracted";
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  technologies: string[];
  githubUrl: string;
  liveUrl: string;
  confirmed: boolean;
  source: "manual" | "ai_extracted";
}

export interface JobPreferences {
  preferredTitles: string[];
  preferredLocations: string[];
  workModes: WorkMode[];
  experienceLevel: ExperienceLevelPreference;
  employmentTypes: string[];
  minExpectedSalary: number | null;
  salaryCurrency: string;
  confirmed: boolean;
}

export interface CandidateProfile {
  id: string;
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  currentLocation: string;
  portfolioUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  yearsExperience: number | null;
  identifiesAsFresher: boolean | null;
  experienceConfirmed: boolean;
  summary: string;
  personalSource: "manual" | "ai_extracted";
  personalConfirmed: boolean;
  reviewedAt: string | null;
  activeResume: ResumeDocumentMeta | null;
  skills: SkillItem[];
  education: EducationItem[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  jobPreferences: JobPreferences;
}

export interface ConfirmedCandidateSnapshot {
  fullName: string;
  headline: string;
  email: string;
  currentLocation: string;
  portfolioUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  yearsExperience: number | null;
  identifiesAsFresher: boolean | null;
  experienceConfirmed: boolean;
  summary: string;
  skills: Array<{
    name: string;
    category: SkillCategory;
    proficiency: SkillProficiency | null;
  }>;
  education: EducationItem[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  jobPreferences: JobPreferences | null;
  resumeUploaded: boolean;
  profileReviewed: boolean;
}

// ============================================================================
// Multi-Source Job Discovery & Fresher Hiring Intelligence Types
// ============================================================================

export type DiscoveryPlatform =
  | "x"
  | "linkedin"
  | "reddit"
  | "hackernews"
  | "company_career"
  | "greenhouse"
  | "lever"
  | "ashby"
  | "amazon_jobs"
  | "remotive"
  | "arbeitnow"
  | "manual";

export type JobLegitimacyStatus =
  | "VERIFIED"
  | "NEEDS_VERIFICATION"
  | "SUSPICIOUS";

export type EligibilityVerdict =
  | "Eligible"
  | "Potentially eligible"
  | "Not eligible"
  | "Eligibility information unavailable";

export type IndiaCompatibilityStatus =
  | "india_location"
  | "remote_india_explicit"
  | "remote_unspecified"
  | "outside_india";

export interface CompanyTrustReviewSource {
  label: string;
  url: string;
  note: string;
}

export interface CompanyTrustInfo {
  id: string;
  companyName: string;
  normalizedCompany: string;
  officialDomain: string;
  domainVerified: boolean;
  reputationStatus: "verified_domain" | "unverified" | "caution";
  identityNotes: string;
  fraudSignals: string[];
  reviewSources: CompanyTrustReviewSource[];
  reviewsStatus: "checked" | "unavailable";
  lastCheckedAt: string;
}

export interface QualificationCheckResult {
  qualified: boolean;
  exclusionReasons: string[];
  indiaCompatibility: IndiaCompatibilityStatus;
  indiaReason: string;
  profileMatched: boolean;
}

export type FresherRadarVisibilityState =
  | {
      visible: true;
      status: "visible";
      reason: string;
    }
  | {
      visible: false;
      status: "hidden_experienced" | "needs_confirmation";
      reason: string;
    };

export interface SourceReference {
  platform: DiscoveryPlatform;
  url: string;
  externalId: string;
  discoveredAt: string;
  authorHandle?: string;
}

export interface EligibilityAnalysisResult {
  verdict: EligibilityVerdict;
  reasons: string[];
  matchedCriteria: string[];
  unmetCriteria: string[];
  missingProfileData: string[];
}

export interface DiscoveredOpportunity {
  id: string;
  dedupeKey: string;
  title: string;
  company: string;
  description: string;
  category: string;
  requiredSkills: string[];
  preferredSkills: string[];
  location: string;
  workArrangement: "Remote" | "Hybrid" | "On-site" | "Unspecified";
  employmentType: string;
  experienceRequirements: string;
  minYearsExperience: number | null;
  maxYearsExperience: number | null;
  isFresherDrive: boolean;
  fresherCampaignName: string;
  eligibleBatches: string[];
  educationRequirements: string;
  minGradeRequirement: string;
  backlogPolicy: string;
  gapPolicy: string;
  agePolicy: string;
  registrationWindow: string;
  otherConditions: string;
  salary: string;
  originalAnnouncementUrl: string;
  originalPlatform: DiscoveryPlatform;
  authorHandle: string;
  authorName: string;
  officialApplicationUrl: string;
  companyCareerUrl: string;
  postedAt: string | null;
  discoveredAt: string;
  lastVerifiedAt: string;
  verificationStatus: JobLegitimacyStatus;
  verificationNotes: string;
  fraudSignals: string[];
  expiresAt: string | null;
  isActive: boolean;
  sourceReferences: SourceReference[];
  isSaved: boolean;
  savedAt: string | null;
  indiaCompatibility: IndiaCompatibilityStatus;
  indiaEligibilityReason: string;
  qualificationPassed: boolean;
  exclusionReasons: string[];
  lastReverifiedAt: string | null;
  destinationHttpStatus: number | null;
  destinationFinalUrl: string;
  destinationCheckedAt: string | null;
  companyTrust: CompanyTrustInfo | null;
  // Computed against confirmed candidate profile:
  relevanceScore: number;
  relevanceReasons: string[];
  matchedSkills: string[];
  missingSkills: string[];
  eligibility: EligibilityAnalysisResult;
}

export type TrackedApplicationStatus =
  | "Preparing"
  | "ReadyToSubmit"
  | "Submitted"
  | "Interview"
  | "Offer"
  | "Rejected";

export interface ApplicationFormField {
  label: string;
  value: string;
  source: "confirmed_profile";
}

export interface InterviewPrepTopic {
  topic: string;
  reason: string;
}

export interface ApplicationPrepPack {
  opportunityId: string;
  eligibilityVerdict: EligibilityVerdict;
  whyItMatches: string[];
  missingRequirements: string[];
  officialDestinationUrl: string;
  destinationStatusNote: string;
  recruiterContacts: Array<{
    name: string;
    role: string;
    email: string;
    profileUrl: string;
    source: string;
    verificationStatus: VerificationStatus;
  }>;
  recruiterStatusNote: string;
  formFields: ApplicationFormField[];
  profileReadinessGaps: string[];
  tailoredEmailSubject: string;
  tailoredEmailBody: string;
  interviewPrepChecklist: InterviewPrepTopic[];
}

export interface TrackedApplicationItem {
  id: string;
  discoveredJobId: string | null;
  title: string;
  company: string;
  location: string;
  applicationUrl: string;
  recruiterName: string;
  recruiterEmail: string;
  recruiterSource: string;
  status: TrackedApplicationStatus;
  submissionConfirmed: boolean;
  submittedAt: string | null;
  deadline: string | null;
  followUpDate: string | null;
  followUpDone: boolean;
  notes: string;
  prepData: Partial<ApplicationPrepPack>;
  history: ApplicationEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface WatchlistCompanyItem {
  id: string;
  name: string;
  slug: string;
  careerUrl: string;
  atsProvider: string;
  atsBoardToken: string;
  programmes: string[];
  isFresherTarget: boolean;
  enabled: boolean;
  lastCheckedAt: string | null;
  lastStatus: string;
  lastNote: string;
}

export interface DiscoverySourceStatusItem {
  id: string;
  displayName: string;
  category: "social" | "company_career" | "ats" | "job_board";
  enabled: boolean;
  accessStatus:
    | "connected"
    | "credentials_required"
    | "access_restricted"
    | "error"
    | "ok"
    | "ready";
  statusMessage: string;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastRetrievedCount: number;
  lastError: string;
  rateLimitResetAt: string | null;
}

export interface DiscoveryAlertItem {
  id: string;
  type: string;
  title: string;
  message: string;
  jobId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface DiscoveryScheduleConfig {
  scheduleEnabled: boolean;
  intervalMinutes: number;
  lastRunAt: string | null;
}

export interface RecruiterContact {
  id: string;
  name: string;
  role: string;
  company: string;
  email: string;
  profileUrl: string;
  source: string;
  verificationStatus: VerificationStatus;
  lastVerified: string;
  notes?: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  companyInitials: string;
  companyStage: string;
  companySummary: string;
  location: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  salaryRange: string;
  source: JobSource;
  postedAt: string;
  postedDaysAgo: number;
  summary: string;
  description: string[];
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  recruiterId: string;
  matchHighlight: string;
  url: string;
}

export interface ApplicationEvent {
  id: string;
  date: string;
  label: string;
  note?: string;
}

export interface ApplicationItem {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  appliedAt: string;
  followUpDate: string;
  followUpDone: boolean;
  notes: string;
  history: ApplicationEvent[];
}

export interface OutreachDraft {
  id: string;
  jobId: string;
  recruiterId: string;
  subject: string;
  body: string;
  tone: EmailTone;
  approved: boolean;
  status: "draft" | "sent_preview";
  updatedAt: string;
  sentAt?: string;
}

export interface WorkspaceSettings {
  theme: ThemeMode;
  gmailConnectedPreview: boolean;
  gmailAddress: string;
  defaultFollowUpDays: number;
  emailSignature: string;
  showAiSuggestions: boolean;
}

// ============================================================================
// Conversational Assistant Types
// ============================================================================

export type RecruiterConfidence = "high" | "medium" | "unavailable";

export interface PublicRecruiterFinding {
  name: string;
  role: string;
  email: string;
  profileUrl: string;
  sourceUrl: string;
  sourceLabel: string;
  confidence: RecruiterConfidence;
  notes: string;
}

export interface RecruiterLookupResult {
  jobId: string;
  company: string;
  roleTitle: string;
  findings: PublicRecruiterFinding[];
  checkedSources: string[];
  summaryNote: string;
}

export type OnboardingPreferenceGap =
  | "experienceConfirmation"
  | "preferredTitles"
  | "preferredLocations"
  | "workModes"
  | "experienceLevel"
  | "education";

export type LinkedInVacancyClassification =
  | "Verified"
  | "Needs further verification"
  | "Excluded due to serious risk";

export type EmailConfidenceLabel =
  | "Verified public source"
  | "Unconfirmed"
  | "Unavailable";

export interface CompanyReviewSourceEvidence {
  sourceName: string;
  sourceUrl: string;
  rating: string | null;
  reviewCount: string | null;
  reviewDate: string | null;
  checkedAt: string;
  accessStatus: "retrieved" | "restricted" | "unavailable";
  sentimentSummary: string;
  concerns: string[];
}

export interface CompanyIntelligenceReport {
  officialName: string;
  officialWebsite: string;
  officialDomain: string;
  domainVerified: boolean;
  linkedinCompanyUrl: string;
  headquarters: string;
  operatingLocations: string[];
  industry: string;
  companySize: string;
  identitySourceUrl: string;
  identityCheckedAt: string;
  reputationStatus: "verified_domain" | "unverified" | "caution";
  overallSentimentNote: string;
  reviewSources: CompanyReviewSourceEvidence[];
  scamWarnings: string[];
  vacancyClassification: LinkedInVacancyClassification;
  appearsOnOfficialCareers: boolean | null;
  officialCareerMatchUrl: string;
  applicationUrlStatus: string;
  recruiterAssociationVerified: boolean;
  consistencyNotes: string;
  jobStatus: "open" | "closed_or_expired" | "unconfirmed";
  verificationChecks: Array<{
    check: string;
    status: "passed" | "warning" | "restricted" | "failed";
    detail: string;
  }>;
  checkedAt: string;
}

export interface LinkedInDiscoveredRecruiter {
  id: string;
  name: string;
  designation: string;
  company: string;
  linkedinProfileUrl: string;
  associationWithVacancy: string;
  relevanceScore: number;
  relevanceLabel:
    | "Direct Job Poster"
    | "Company Recruiting Lead"
    | "Technical / HR Recruiter"
    | "Hiring Team Contact";
  evidenceSource: string;
  evidenceSourceUrl: string;
  checkedAt: string;
}

export interface LinkedInDiscoveredEmail {
  email: string;
  recruiterName: string;
  confidenceLabel: EmailConfidenceLabel;
  sourceName: string;
  sourceUrl: string;
  syntaxValid: boolean;
  emailDomain: string;
  matchesOfficialDomain: boolean;
  mxRecordsFound: boolean | null;
  mxHosts: string[];
  mailboxVerificationNote: string;
  isGenericInbox: boolean;
}

export interface LinkedInCompatibilityAssessment {
  overallAssessment:
    | "Strong Alignment"
    | "Moderate Alignment"
    | "Partial Alignment"
    | "Limited Alignment"
    | "Profile Confirmation Needed";
  matchedSkills: string[];
  missingSkills: string[];
  experienceCompatibility: string;
  professionalYearsConfirmed: number | null;
  internshipCountConfirmed: number;
  educationCompatibility: string;
  locationCompatibility: string;
  potentialEligibilityIssues: string[];
  eligibilityVerdict: EligibilityVerdict;
  primaryReason: string;
  recommendations: string[];
}

export interface LinkedInIntelligenceReport {
  vacancySourceUrl?: string;
  jobId: string;
  originalLinkedinUrl: string;
  canonicalLinkedinUrl: string;
  linkedinJobId: string;
  researchedAt: string;
  extractionStatus: "retrieved_public" | "manual_input_used" | "partial";
  accessNote: string;
  overview: {
    title: string;
    company: string;
    companyLinkedinUrl: string;
    companyOfficialWebsite: string;
    location: string;
    workArrangement: "Remote" | "Hybrid" | "On-site" | "Unspecified";
    employmentType: string;
    experienceRequirements: string;
    educationRequirements: string;
    graduationBatchEligibility: string[];
    salary: string;
    postedDate: string;
    applicationDeadline: string;
    officialApplicationUrl: string;
    originalLinkedinUrl: string;
    responsibilities: string[];
    requiredSkills: string[];
    preferredSkills: string[];
    description: string;
  };
  companyIntelligence: CompanyIntelligenceReport;
  recruiters: LinkedInDiscoveredRecruiter[];
  recruiterDiscoveryNote: string;
  recruiterCheckedSources: Array<{
    label: string;
    url: string;
    status: "checked" | "restricted" | "unavailable";
    note: string;
  }>;
  emails: LinkedInDiscoveredEmail[];
  emailDiscoveryNote: string;
  compatibility: LinkedInCompatibilityAssessment;
  limitations: string[];
}

export interface LinkedInGeneratedEmailDraft {
  subject: string;
  body: string;
  recipientEmail: string;
  recipientName: string;
  recipientConfidence: EmailConfidenceLabel;
  recipientSource: string;
  tone: "concise" | "professional" | "short" | "warm";
}

export type ChatAttachment =
  | {
      type: "jobs";
      title: string;
      jobs: DiscoveredOpportunity[];
    }
  | {
      type: "job_inspection";
      submittedUrl: string;
      needsManualDescription: boolean;
      accessNote: string;
      opportunity?: DiscoveredOpportunity;
      responsibilities: string[];
      recruiterLookup?: RecruiterLookupResult;
    }
  | {
      type: "linkedin_intelligence";
      report: LinkedInIntelligenceReport;
      emailDraft?: LinkedInGeneratedEmailDraft;
      screenshotPreviewName?: string;
    }
  | {
      type: "linkedin_manual_prompt";
      submittedUrl: string;
      canonicalUrl: string;
      linkedinJobId: string;
      accessNote: string;
      partialTitle?: string;
      partialCompany?: string;
    }
  | {
      type: "recruiter";
      lookup: RecruiterLookupResult;
    }
  | {
      type: "resume_onboarding";
      fileName: string;
      summaryNote: string;
      unconfirmedCount: number;
      missingPreferences: OnboardingPreferenceGap[];
      warnings: string[];
    }
  | {
      type: "comparison";
      jobs: DiscoveredOpportunity[];
    }
  | {
      type: "email_draft";
      jobId: string;
      title: string;
      company: string;
      subject: string;
      body: string;
      recipientNote: string;
      applicationUrl: string;
      confidenceLabel?: EmailConfidenceLabel;
      recipientSource?: string;
    }
  | {
      type: "interview_prep";
      jobId: string;
      title: string;
      company: string;
      checklist: InterviewPrepTopic[];
      missingSkills: string[];
    }
  | {
      type: "application_tracked";
      application: TrackedApplicationItem;
      note: string;
    };

export interface ChatConversationContext {
  lastPublicRecruiterLookup?: RecruiterLookupResult | null;
  lastShownJobIds: string[];
  focusedJobId?: string | null;
  focusedLinkedinJobId?: string | null;
  lastRecruiterIndex?: number;
  lastDraftedEmail?: LinkedInGeneratedEmailDraft | null;
  pendingManualUrl?: {
    url: string;
    canonicalUrl?: string;
    linkedinJobId?: string;
    title?: string;
    company?: string;
  } | null;
  onboardingPending?: boolean;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  attachments: ChatAttachment[];
  createdAt: string;
}

export interface ChatConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessagePreview?: string;
}

export interface ChatConversationDetail extends ChatConversationSummary {
  context: ChatConversationContext;
  messages: ChatMessageItem[];
}
