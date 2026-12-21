-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "CandidateProfile" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "fullName" TEXT NOT NULL DEFAULT '',
    "headline" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "currentLocation" TEXT NOT NULL DEFAULT '',
    "portfolioUrl" TEXT NOT NULL DEFAULT '',
    "githubUrl" TEXT NOT NULL DEFAULT '',
    "linkedinUrl" TEXT NOT NULL DEFAULT '',
    "yearsExperience" INTEGER,
    "identifiesAsFresher" BOOLEAN,
    "experienceConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "summary" TEXT NOT NULL DEFAULT '',
    "personalSource" TEXT NOT NULL DEFAULT 'manual',
    "personalConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "extractedPersonalJson" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeDocument" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "pageCount" INTEGER NOT NULL DEFAULT 0,
    "extractedText" TEXT NOT NULL,
    "extractionStatus" TEXT NOT NULL DEFAULT 'completed',
    "parserProvider" TEXT NOT NULL DEFAULT 'heuristic-local',
    "aiConfigured" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResumeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateSkill" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'other',
    "proficiency" TEXT,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateEducation" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "graduationYear" TEXT NOT NULL DEFAULT '',
    "gradeOrCgpa" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'manual',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateEducation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateExperience" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "employmentType" TEXT NOT NULL DEFAULT '',
    "duration" TEXT NOT NULL DEFAULT '',
    "responsibilitiesJson" TEXT NOT NULL DEFAULT '[]',
    "source" TEXT NOT NULL DEFAULT 'manual',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateExperience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateProject" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "technologiesJson" TEXT NOT NULL DEFAULT '[]',
    "githubUrl" TEXT NOT NULL DEFAULT '',
    "liveUrl" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'manual',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobPreferences" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "preferredTitlesJson" TEXT NOT NULL DEFAULT '[]',
    "preferredLocationsJson" TEXT NOT NULL DEFAULT '[]',
    "workModesJson" TEXT NOT NULL DEFAULT '[]',
    "experienceLevel" TEXT NOT NULL DEFAULT '',
    "employmentTypesJson" TEXT NOT NULL DEFAULT '[]',
    "minExpectedSalary" INTEGER,
    "salaryCurrency" TEXT NOT NULL DEFAULT 'USD',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobPreferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveredJob" (
    "id" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "normalizedCompany" TEXT NOT NULL,
    "normalizedTitle" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'engineering',
    "requiredSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "preferredSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "location" TEXT NOT NULL DEFAULT '',
    "workArrangement" TEXT NOT NULL DEFAULT 'Unspecified',
    "employmentType" TEXT NOT NULL DEFAULT '',
    "experienceRequirements" TEXT NOT NULL DEFAULT '',
    "minYearsExperience" INTEGER,
    "maxYearsExperience" INTEGER,
    "isFresherDrive" BOOLEAN NOT NULL DEFAULT false,
    "fresherCampaignName" TEXT NOT NULL DEFAULT '',
    "eligibleBatchesJson" TEXT NOT NULL DEFAULT '[]',
    "educationRequirements" TEXT NOT NULL DEFAULT '',
    "minGradeRequirement" TEXT NOT NULL DEFAULT '',
    "backlogPolicy" TEXT NOT NULL DEFAULT '',
    "gapPolicy" TEXT NOT NULL DEFAULT '',
    "agePolicy" TEXT NOT NULL DEFAULT '',
    "registrationWindow" TEXT NOT NULL DEFAULT '',
    "otherConditions" TEXT NOT NULL DEFAULT '',
    "salary" TEXT NOT NULL DEFAULT '',
    "originalAnnouncementUrl" TEXT NOT NULL,
    "originalPlatform" TEXT NOT NULL,
    "authorHandle" TEXT NOT NULL DEFAULT '',
    "authorName" TEXT NOT NULL DEFAULT '',
    "officialApplicationUrl" TEXT NOT NULL DEFAULT '',
    "companyCareerUrl" TEXT NOT NULL DEFAULT '',
    "postedAt" TIMESTAMP(3),
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verificationStatus" TEXT NOT NULL DEFAULT 'NEEDS_VERIFICATION',
    "verificationNotes" TEXT NOT NULL DEFAULT '',
    "fraudSignalsJson" TEXT NOT NULL DEFAULT '[]',
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sourceReferencesJson" TEXT NOT NULL DEFAULT '[]',
    "isSaved" BOOLEAN NOT NULL DEFAULT false,
    "savedAt" TIMESTAMP(3),
    "indiaCompatibility" TEXT NOT NULL DEFAULT 'unknown',
    "indiaEligibilityReason" TEXT NOT NULL DEFAULT '',
    "qualificationPassed" BOOLEAN NOT NULL DEFAULT false,
    "exclusionReasonsJson" TEXT NOT NULL DEFAULT '[]',
    "lastReverifiedAt" TIMESTAMP(3),
    "destinationHttpStatus" INTEGER,
    "destinationFinalUrl" TEXT NOT NULL DEFAULT '',
    "destinationCheckedAt" TIMESTAMP(3),
    "companyTrustId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveredJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationLog" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WatchlistCompany" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "careerUrl" TEXT NOT NULL,
    "atsProvider" TEXT NOT NULL DEFAULT 'company_career',
    "atsBoardToken" TEXT NOT NULL DEFAULT '',
    "programmesJson" TEXT NOT NULL DEFAULT '[]',
    "isFresherTarget" BOOLEAN NOT NULL DEFAULT true,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastCheckedAt" TIMESTAMP(3),
    "lastStatus" TEXT NOT NULL DEFAULT 'pending',
    "lastNote" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WatchlistCompany_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoverySourceState" (
    "id" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "accessStatus" TEXT NOT NULL DEFAULT 'ready',
    "statusMessage" TEXT NOT NULL DEFAULT '',
    "lastAttemptAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lastRetrievedCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT NOT NULL DEFAULT '',
    "rateLimitResetAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoverySourceState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryAlert" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "jobId" TEXT,
    "dedupeKey" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoveryAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "scheduleEnabled" BOOLEAN NOT NULL DEFAULT false,
    "intervalMinutes" INTEGER NOT NULL DEFAULT 60,
    "lastRunAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoveryConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyTrust" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "normalizedCompany" TEXT NOT NULL,
    "officialDomain" TEXT NOT NULL DEFAULT '',
    "domainVerified" BOOLEAN NOT NULL DEFAULT false,
    "reputationStatus" TEXT NOT NULL DEFAULT 'unverified',
    "identityNotes" TEXT NOT NULL DEFAULT '',
    "fraudSignalsJson" TEXT NOT NULL DEFAULT '[]',
    "reviewSourcesJson" TEXT NOT NULL DEFAULT '[]',
    "reviewsStatus" TEXT NOT NULL DEFAULT 'unavailable',
    "lastCheckedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyTrust_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrackedApplication" (
    "id" TEXT NOT NULL,
    "discoveredJobId" TEXT,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT '',
    "applicationUrl" TEXT NOT NULL DEFAULT '',
    "recruiterName" TEXT NOT NULL DEFAULT '',
    "recruiterEmail" TEXT NOT NULL DEFAULT '',
    "recruiterSource" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Preparing',
    "submissionConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "submittedAt" TIMESTAMP(3),
    "deadline" TIMESTAMP(3),
    "followUpDate" TIMESTAMP(3),
    "followUpDone" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT NOT NULL DEFAULT '',
    "prepDataJson" TEXT NOT NULL DEFAULT '{}',
    "historyJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrackedApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatConversation" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'New job search',
    "contextJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "attachmentsJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LinkedInIntelligenceDossier" (
    "id" TEXT NOT NULL,
    "discoveredJobId" TEXT NOT NULL,
    "canonicalLinkedinUrl" TEXT NOT NULL,
    "linkedinJobId" TEXT NOT NULL DEFAULT '',
    "reportJson" TEXT NOT NULL DEFAULT '{}',
    "lastResearchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LinkedInIntelligenceDossier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobPreferences_profileId_key" ON "JobPreferences"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveredJob_dedupeKey_key" ON "DiscoveredJob"("dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "WatchlistCompany_slug_key" ON "WatchlistCompany"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoveryAlert_dedupeKey_key" ON "DiscoveryAlert"("dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyTrust_normalizedCompany_key" ON "CompanyTrust"("normalizedCompany");

-- CreateIndex
CREATE UNIQUE INDEX "LinkedInIntelligenceDossier_discoveredJobId_key" ON "LinkedInIntelligenceDossier"("discoveredJobId");

-- AddForeignKey
ALTER TABLE "ResumeDocument" ADD CONSTRAINT "ResumeDocument_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateSkill" ADD CONSTRAINT "CandidateSkill_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateEducation" ADD CONSTRAINT "CandidateEducation_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateExperience" ADD CONSTRAINT "CandidateExperience_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateProject" ADD CONSTRAINT "CandidateProject_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobPreferences" ADD CONSTRAINT "JobPreferences_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveredJob" ADD CONSTRAINT "DiscoveredJob_companyTrustId_fkey" FOREIGN KEY ("companyTrustId") REFERENCES "CompanyTrust"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationLog" ADD CONSTRAINT "VerificationLog_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "DiscoveredJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrackedApplication" ADD CONSTRAINT "TrackedApplication_discoveredJobId_fkey" FOREIGN KEY ("discoveredJobId") REFERENCES "DiscoveredJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinkedInIntelligenceDossier" ADD CONSTRAINT "LinkedInIntelligenceDossier_discoveredJobId_fkey" FOREIGN KEY ("discoveredJobId") REFERENCES "DiscoveredJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
