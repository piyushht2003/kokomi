import { evaluateCandidateEligibility } from "@/lib/discovery/eligibility";
import { evaluateIndiaLocationCompatibility } from "@/lib/discovery/qualification";
import type { ExtractedLinkedInJob } from "@/lib/linkedin/job-extractor";
import type {
  CandidateProfile,
  CompanyIntelligenceReport,
  LinkedInCompatibilityAssessment,
} from "@/types/kokomi";

function normSkill(s: string): string {
  return s.trim().toLowerCase();
}

/**
 * Compares the extracted LinkedIn opportunity strictly against the confirmed
 * Resume & Candidate Profile module without inventing match percentages.
 */
export function assessLinkedInCompatibility(
  extracted: ExtractedLinkedInJob,
  companyIntel: CompanyIntelligenceReport,
  profile: CandidateProfile
): LinkedInCompatibilityAssessment {
  const confirmedSkills = profile.skills.filter((s) => s.confirmed);
  const confirmedEdu = profile.education.filter((e) => e.confirmed);
  const confirmedExp = profile.experience.filter((e) => e.confirmed);

  const internships = confirmedExp.filter(
    (e) =>
      /\bintern/i.test(e.employmentType) || /\bintern/i.test(e.jobTitle)
  );
  const fullTimeEntries = confirmedExp.filter(
    (e) =>
      !/\bintern/i.test(e.employmentType) && !/\bintern/i.test(e.jobTitle)
  );

  const confirmedSkillSet = new Set(
    confirmedSkills.map((s) => normSkill(s.name))
  );
  const allJobSkills = Array.from(
    new Set([...extracted.requiredSkills, ...extracted.preferredSkills])
  );

  const matchedSkills = allJobSkills.filter((s) =>
    confirmedSkillSet.has(normSkill(s))
  );
  const missingSkills = allJobSkills.filter(
    (s) => !confirmedSkillSet.has(normSkill(s))
  );

  const eligibility = evaluateCandidateEligibility(
    {
      title: extracted.title,
      description: extracted.description,
      eligibleBatches: extracted.graduationBatchEligibility,
      educationRequirements: extracted.educationRequirements,
      minGradeRequirement: "",
      backlogPolicy: "",
      gapPolicy: "",
      agePolicy: "",
      minYearsExperience: extracted.minYearsExperience,
      maxYearsExperience: extracted.maxYearsExperience,
      location: extracted.location,
      workArrangement: extracted.workArrangement,
      isFresherDrive: false,
    },
    profile
  );

  const indiaCheck = evaluateIndiaLocationCompatibility(
    {
      title: extracted.title,
      location: extracted.location,
      workArrangement: extracted.workArrangement,
      description: extracted.description,
    },
    profile
  );

  // Separate full-time vs internship experience comparison
  let experienceCompatibility: string;
  if (!profile.experienceConfirmed || profile.yearsExperience === null) {
    experienceCompatibility =
      "Unconfirmed — confirm your professional experience years in Resume & Profile (internships are evaluated separately).";
  } else {
    const expParts: string[] = [
      `${profile.yearsExperience} yr(s) confirmed full-time experience`,
    ];
    if (internships.length > 0) {
      expParts.push(`${internships.length} confirmed internship(s)`);
    } else if (fullTimeEntries.length > 0) {
      expParts.push(`${fullTimeEntries.length} full-time entry(ies)`);
    }

    if (
      extracted.minYearsExperience !== null &&
      profile.yearsExperience < extracted.minYearsExperience
    ) {
      experienceCompatibility = `Gap: role states ${extracted.minYearsExperience}+ yrs, profile has ${expParts.join(" + ")}.`;
    } else if (extracted.experienceRequirements) {
      experienceCompatibility = `Aligned (${expParts.join(" + ")}) vs requirement: ${extracted.experienceRequirements}.`;
    } else {
      experienceCompatibility = `Profile has ${expParts.join(" + ")}; role does not specify strict year cutoffs.`;
    }
  }

  let educationCompatibility: string;
  if (confirmedEdu.length === 0) {
    educationCompatibility =
      "No confirmed education record yet in Resume & Profile.";
  } else {
    const latestEdu = confirmedEdu[0];
    const batchText =
      extracted.graduationBatchEligibility.length > 0
        ? ` | Listed batches: ${extracted.graduationBatchEligibility.join(", ")}`
        : "";
    educationCompatibility = `${latestEdu.degree} (${latestEdu.institution}${
      latestEdu.graduationYear ? `, ${latestEdu.graduationYear}` : ""
    })${batchText}.`;
  }

  const locationCompatibility = indiaCheck.reason;

  const potentialEligibilityIssues = Array.from(
    new Set([
      ...eligibility.unmetCriteria,
      ...eligibility.missingProfileData,
      ...(indiaCheck.status === "outside_india" ||
      !indiaCheck.matchesPreferredLocations
        ? [indiaCheck.reason]
        : []),
    ])
  );

  let overallAssessment: LinkedInCompatibilityAssessment["overallAssessment"];
  if (confirmedSkills.length === 0 || !profile.experienceConfirmed) {
    overallAssessment = "Profile Confirmation Needed";
  } else if (
    eligibility.verdict === "Not eligible" ||
    matchedSkills.length === 0
  ) {
    overallAssessment = "Limited Alignment";
  } else if (
    missingSkills.length <= 1 &&
    eligibility.unmetCriteria.length === 0 &&
    indiaCheck.status !== "outside_india"
  ) {
    overallAssessment = "Strong Alignment";
  } else if (matchedSkills.length >= Math.max(1, Math.ceil(allJobSkills.length / 2))) {
    overallAssessment = "Moderate Alignment";
  } else {
    overallAssessment = "Partial Alignment";
  }

  const primaryReason =
    eligibility.reasons[0] ||
    (matchedSkills.length > 0
      ? `Matches ${matchedSkills.length} confirmed skill(s) (${matchedSkills
          .slice(0, 4)
          .join(", ")}).`
      : "No overlapping required technical skills found between listing and confirmed profile.");

  const recommendations: string[] = [];
  if (confirmedSkills.length === 0) {
    recommendations.push(
      "Confirm your extracted skills and experience in Resume & Profile before applying."
    );
  }
  if (missingSkills.length > 0) {
    recommendations.push(
      `Review missing/unconfirmed listed skills (${missingSkills
        .slice(0, 4)
        .join(", ")}) and highlight only verified work you can defend.`
    );
  }
  if (companyIntel.vacancyClassification !== "Verified") {
    recommendations.push(
      "Confirm the role appears directly on the company's official career portal before submitting."
    );
  } else if (companyIntel.officialCareerMatchUrl || extracted.officialApplicationUrl) {
    recommendations.push(
      "Prefer applying directly through the verified official company portal alongside any verified recruiter outreach."
    );
  }

  return {
    overallAssessment,
    matchedSkills,
    missingSkills,
    experienceCompatibility,
    professionalYearsConfirmed: profile.yearsExperience,
    internshipCountConfirmed: internships.length,
    educationCompatibility,
    locationCompatibility,
    potentialEligibilityIssues,
    eligibilityVerdict: eligibility.verdict,
    primaryReason,
    recommendations,
  };
}
