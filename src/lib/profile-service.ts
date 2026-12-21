import { ensureCandidateProfile, prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";
import type { ParsedResumeData } from "@/lib/ai/resume-parser";
import { deleteResumeFile } from "@/lib/resume/storage";
import type {
  CandidateProfile,
  ConfirmedCandidateSnapshot,
  EducationItem,
  ExperienceItem,
  ExperienceLevelPreference,
  JobPreferences,
  ParserProvider,
  ProjectItem,
  SkillCategory,
  SkillItem,
  SkillProficiency,
  WorkMode,
} from "@/types/kokomi";

function safeJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function serializeDbProfile(
  row: Awaited<ReturnType<typeof ensureCandidateProfile>>
): CandidateProfile {
  const active = row.resumes[0] ?? null;
  const prefs = row.jobPreferences;

  const jobPreferences: JobPreferences = prefs
    ? {
        preferredTitles: safeJsonArray<string>(prefs.preferredTitlesJson),
        preferredLocations: safeJsonArray<string>(prefs.preferredLocationsJson),
        workModes: safeJsonArray<WorkMode>(prefs.workModesJson),
        experienceLevel:
          (prefs.experienceLevel as ExperienceLevelPreference) || "",
        employmentTypes: safeJsonArray<string>(prefs.employmentTypesJson),
        minExpectedSalary: prefs.minExpectedSalary ?? null,
        salaryCurrency: prefs.salaryCurrency || "USD",
        confirmed: prefs.confirmed,
      }
    : {
        preferredTitles: [],
        preferredLocations: [],
        workModes: [],
        experienceLevel: "",
        employmentTypes: [],
        minExpectedSalary: null,
        salaryCurrency: "USD",
        confirmed: false,
      };

  return {
    id: row.id,
    fullName: row.fullName,
    headline: row.headline,
    email: row.email,
    phone: row.phone,
    currentLocation: row.currentLocation,
    portfolioUrl: row.portfolioUrl,
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    yearsExperience: row.yearsExperience ?? null,
    identifiesAsFresher: row.identifiesAsFresher ?? null,
    experienceConfirmed: row.experienceConfirmed,
    summary: row.summary,
    personalSource:
      row.personalSource === "ai_extracted" ? "ai_extracted" : "manual",
    personalConfirmed: row.personalConfirmed,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    activeResume: active
      ? {
          id: active.id,
          originalName: active.originalName,
          sizeBytes: active.sizeBytes,
          pageCount: active.pageCount,
          extractionStatus: active.extractionStatus,
          parserProvider: (active.parserProvider as ParserProvider) || "heuristic-local",
          aiConfigured: active.aiConfigured,
          uploadedAt: active.uploadedAt.toISOString(),
        }
      : null,
    skills: row.skills.map(
      (s): SkillItem => ({
        id: s.id,
        name: s.name,
        category: (s.category as SkillCategory) || "other",
        proficiency: (s.proficiency as SkillProficiency | null) ?? null,
        confirmed: s.confirmed,
        source: s.source === "ai_extracted" ? "ai_extracted" : "manual",
      })
    ),
    education: row.education.map(
      (e): EducationItem => ({
        id: e.id,
        institution: e.institution,
        degree: e.degree,
        graduationYear: e.graduationYear,
        gradeOrCgpa: e.gradeOrCgpa,
        confirmed: e.confirmed,
        source: e.source === "ai_extracted" ? "ai_extracted" : "manual",
      })
    ),
    experience: row.experience.map(
      (exp): ExperienceItem => ({
        id: exp.id,
        company: exp.company,
        jobTitle: exp.jobTitle,
        employmentType: exp.employmentType,
        duration: exp.duration,
        responsibilities: safeJsonArray<string>(exp.responsibilitiesJson),
        confirmed: exp.confirmed,
        source: exp.source === "ai_extracted" ? "ai_extracted" : "manual",
      })
    ),
    projects: row.projects.map(
      (p): ProjectItem => ({
        id: p.id,
        name: p.name,
        description: p.description,
        technologies: safeJsonArray<string>(p.technologiesJson),
        githubUrl: p.githubUrl,
        liveUrl: p.liveUrl,
        confirmed: p.confirmed,
        source: p.source === "ai_extracted" ? "ai_extracted" : "manual",
      })
    ),
    jobPreferences,
  };
}

export async function getFullCandidateProfile(): Promise<CandidateProfile> {
  const row = await ensureCandidateProfile(await getCurrentUserId());
  return serializeDbProfile(row);
}

/**
 * Exposes strictly confirmed candidate data for the job-matching service.
 */
export function buildConfirmedCandidateSnapshot(
  profile: CandidateProfile
): ConfirmedCandidateSnapshot {
  const confirmedSkills = profile.skills.filter((s) => s.confirmed);
  const confirmedEducation = profile.education.filter((e) => e.confirmed);
  const confirmedExperience = profile.experience.filter((e) => e.confirmed);
  const confirmedProjects = profile.projects.filter((p) => p.confirmed);

  const hasUnconfirmed =
    (!profile.personalConfirmed &&
      Boolean(profile.fullName || profile.email)) ||
    profile.skills.some((s) => !s.confirmed) ||
    profile.education.some((e) => !e.confirmed) ||
    profile.experience.some((e) => !e.confirmed) ||
    profile.projects.some((p) => !p.confirmed);

  return {
    fullName: profile.personalConfirmed ? profile.fullName : "",
    headline: profile.personalConfirmed ? profile.headline : "",
    email: profile.personalConfirmed ? profile.email : "",
    currentLocation: profile.personalConfirmed ? profile.currentLocation : "",
    portfolioUrl: profile.personalConfirmed ? profile.portfolioUrl : "",
    githubUrl: profile.personalConfirmed ? profile.githubUrl : "",
    linkedinUrl: profile.personalConfirmed ? profile.linkedinUrl : "",
    yearsExperience: profile.experienceConfirmed
      ? profile.yearsExperience
      : null,
    identifiesAsFresher: profile.experienceConfirmed
      ? profile.identifiesAsFresher
      : null,
    experienceConfirmed: profile.experienceConfirmed,
    summary: profile.personalConfirmed ? profile.summary : "",
    skills: confirmedSkills.map((s) => ({
      name: s.name,
      category: s.category,
      proficiency: s.proficiency,
    })),
    education: confirmedEducation,
    experience: confirmedExperience,
    projects: confirmedProjects,
    jobPreferences: profile.jobPreferences.confirmed
      ? profile.jobPreferences
      : null,
    resumeUploaded: Boolean(profile.activeResume),
    profileReviewed: Boolean(profile.activeResume) && !hasUnconfirmed,
  };
}

export async function getConfirmedCandidateProfile(): Promise<ConfirmedCandidateSnapshot> {
  const full = await getFullCandidateProfile();
  return buildConfirmedCandidateSnapshot(full);
}

export async function applyParsedResumeToDatabase(params: {
  parsed: ParsedResumeData;
  resume: {
    originalName: string;
    storedName: string;
    storagePath: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
    pageCount: number;
    extractedText: string;
    parserProvider: ParserProvider;
    aiConfigured: boolean;
  };
}): Promise<CandidateProfile> {
  const profileRow = await ensureCandidateProfile(await getCurrentUserId());

  const previousActiveResumes = await prisma.resumeDocument.findMany({
    where: { profileId: profileRow.id, isActive: true },
    select: { id: true, storedName: true, storagePath: true },
  });

  const existingProfile = await prisma.candidateProfile.findUnique({
    where: { id: profileRow.id },
    include: {
      skills: true,
      education: true,
      experience: true,
      projects: true,
    },
  });

  const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();

  await prisma.$transaction(async (tx) => {
    await tx.resumeDocument.updateMany({
      where: { profileId: profileRow.id, isActive: true },
      data: { isActive: false },
    });

    await tx.resumeDocument.create({
      data: {
        profileId: profileRow.id,
        originalName: params.resume.originalName,
        storedName: params.resume.storedName,
        storagePath: params.resume.storagePath,
        mimeType: params.resume.mimeType,
        sizeBytes: params.resume.sizeBytes,
        sha256: params.resume.sha256,
        pageCount: params.resume.pageCount,
        extractedText: params.resume.extractedText,
        extractionStatus: "completed",
        parserProvider: params.resume.parserProvider,
        aiConfigured: params.resume.aiConfigured,
        isActive: true,
      },
    });

    const p = params.parsed.personal;
    const emailsBothPresent = Boolean(existingProfile?.email && p.email);
    const emailChanged =
      emailsBothPresent && norm(existingProfile!.email) !== norm(p.email);
    const nameChanged =
      Boolean(existingProfile?.fullName && p.fullName) &&
      norm(existingProfile!.fullName) !== norm(p.fullName);
    const isDifferentPersonResume =
      emailChanged || (!emailsBothPresent && nameChanged);

    // Check whether existing confirmed personal details already match the parsed resume
    const coreKeys = [
      "fullName",
      "email",
      "phone",
      "currentLocation",
      "portfolioUrl",
      "githubUrl",
      "linkedinUrl",
    ] as const;

    const hasNewOrChangedPersonalField = coreKeys.some((key) => {
      const incomingVal = norm(p[key]);
      const currentVal = norm(existingProfile?.[key]);
      return Boolean(incomingVal) && incomingVal !== currentVal;
    });

    const nextPersonalData = {
      fullName: p.fullName || (!isDifferentPersonResume ? existingProfile?.fullName || "" : ""),
      headline: p.headline || (!isDifferentPersonResume ? existingProfile?.headline || "" : ""),
      email: p.email || (!isDifferentPersonResume ? existingProfile?.email || "" : ""),
      phone: p.phone || (!isDifferentPersonResume ? existingProfile?.phone || "" : ""),
      currentLocation:
        p.currentLocation ||
        (!isDifferentPersonResume ? existingProfile?.currentLocation || "" : ""),
      portfolioUrl:
        p.portfolioUrl ||
        (!isDifferentPersonResume ? existingProfile?.portfolioUrl || "" : ""),
      githubUrl:
        p.githubUrl ||
        (!isDifferentPersonResume ? existingProfile?.githubUrl || "" : ""),
      linkedinUrl:
        p.linkedinUrl ||
        (!isDifferentPersonResume ? existingProfile?.linkedinUrl || "" : ""),
      summary:
        p.summary ||
        (!isDifferentPersonResume ? existingProfile?.summary || "" : ""),
    };

    const keepPersonalConfirmed =
      Boolean(existingProfile?.personalConfirmed) &&
      !isDifferentPersonResume &&
      !hasNewOrChangedPersonalField;

    await tx.candidateProfile.update({
      where: { id: profileRow.id },
      data: {
        extractedPersonalJson: JSON.stringify(p),
        ...nextPersonalData,
        personalSource: keepPersonalConfirmed ? existingProfile!.personalSource : "ai_extracted",
        personalConfirmed: keepPersonalConfirmed,
      },
    });

    // Always replace prior unconfirmed AI extractions; if uploading a different person's resume,
    // also replace stale prior AI-extracted rows so the old identity does not linger.
    await tx.candidateSkill.deleteMany({
      where: {
        profileId: profileRow.id,
        source: "ai_extracted",
        ...(isDifferentPersonResume ? {} : { confirmed: false }),
      },
    });
    await tx.candidateEducation.deleteMany({
      where: {
        profileId: profileRow.id,
        source: "ai_extracted",
        ...(isDifferentPersonResume ? {} : { confirmed: false }),
      },
    });
    await tx.candidateExperience.deleteMany({
      where: {
        profileId: profileRow.id,
        source: "ai_extracted",
        ...(isDifferentPersonResume ? {} : { confirmed: false }),
      },
    });
    await tx.candidateProject.deleteMany({
      where: {
        profileId: profileRow.id,
        source: "ai_extracted",
        ...(isDifferentPersonResume ? {} : { confirmed: false }),
      },
    });

    const survivingSkills = isDifferentPersonResume
      ? (existingProfile?.skills ?? []).filter((s) => s.source === "manual" && s.confirmed)
      : (existingProfile?.skills ?? []).filter((s) => s.confirmed);
    const existingSkillKeys = new Set(survivingSkills.map((s) => norm(s.name)));

    const newSkills = params.parsed.skills.filter(
      (s) => !existingSkillKeys.has(norm(s.name))
    );
    if (newSkills.length > 0) {
      await tx.candidateSkill.createMany({
        data: newSkills.map((s) => ({
          profileId: profileRow.id,
          name: s.name,
          category: s.category,
          proficiency: null, // Never auto-assigned
          source: "ai_extracted",
          confirmed: false,
        })),
      });
    }

    const survivingEdu = isDifferentPersonResume
      ? (existingProfile?.education ?? []).filter((e) => e.source === "manual" && e.confirmed)
      : (existingProfile?.education ?? []).filter((e) => e.confirmed);

    const newEducation = params.parsed.education.filter((e) => {
      const eDeg = norm(e.degree);
      const eInst = norm(e.institution);
      return !survivingEdu.some(
        (cur) =>
          (eInst && norm(cur.institution) === eInst) ||
          (eDeg && norm(cur.degree) === eDeg && (!eInst || norm(cur.institution).includes(eInst.slice(0, 12))))
      );
    });
    if (newEducation.length > 0) {
      await tx.candidateEducation.createMany({
        data: newEducation.map((e) => ({
          profileId: profileRow.id,
          institution: e.institution,
          degree: e.degree,
          graduationYear: e.graduationYear,
          gradeOrCgpa: e.gradeOrCgpa,
          source: "ai_extracted",
          confirmed: false,
        })),
      });
    }

    const survivingExp = isDifferentPersonResume
      ? (existingProfile?.experience ?? []).filter((e) => e.source === "manual" && e.confirmed)
      : (existingProfile?.experience ?? []).filter((e) => e.confirmed);

    const newExperience = params.parsed.experience.filter((exp) => {
      const comp = norm(exp.company);
      const title = norm(exp.jobTitle);
      return !survivingExp.some(
        (cur) => norm(cur.company) === comp && norm(cur.jobTitle) === title
      );
    });
    if (newExperience.length > 0) {
      await tx.candidateExperience.createMany({
        data: newExperience.map((exp) => ({
          profileId: profileRow.id,
          company: exp.company,
          jobTitle: exp.jobTitle,
          employmentType: exp.employmentType,
          duration: exp.duration,
          responsibilitiesJson: JSON.stringify(exp.responsibilities),
          source: "ai_extracted",
          confirmed: false,
        })),
      });
    }

    const survivingProjects = isDifferentPersonResume
      ? (existingProfile?.projects ?? []).filter((p) => p.source === "manual" && p.confirmed)
      : (existingProfile?.projects ?? []).filter((p) => p.confirmed);

    const newProjects = params.parsed.projects.filter(
      (proj) => !survivingProjects.some((cur) => norm(cur.name) === norm(proj.name))
    );
    if (newProjects.length > 0) {
      await tx.candidateProject.createMany({
        data: newProjects.map((proj) => ({
          profileId: profileRow.id,
          name: proj.name,
          description: proj.description,
          technologiesJson: JSON.stringify(proj.technologies),
          githubUrl: proj.githubUrl,
          liveUrl: proj.liveUrl,
          source: "ai_extracted",
          confirmed: false,
        })),
      });
    }
  });

  // Clean up replaced local PDF files outside transaction
  await Promise.all(
    previousActiveResumes.map((doc) => deleteResumeFile(doc.storedName, doc.storagePath).catch(() => {
      console.warn("Could not remove a previously stored resume.");
    }))
  );

  return getFullCandidateProfile();
}
