import type {
  ApplicationFormField,
  ApplicationPrepPack,
  CandidateProfile,
  DiscoveredOpportunity,
  InterviewPrepTopic,
} from "@/types/kokomi";

/**
 * Builds an honest, confirmed-profile-grounded Application Preparation Pack.
 * Never invents missing fields, recruiter emails, or submission confirmations.
 */
export function buildApplicationPrepPack(
  opportunity: DiscoveredOpportunity,
  profile: CandidateProfile
): ApplicationPrepPack {
  const confirmedSkills = profile.skills.filter((s) => s.confirmed);
  const confirmedEdu = profile.education.filter((e) => e.confirmed);
  const confirmedExp = profile.experience.filter((e) => e.confirmed);
  const confirmedProjects = profile.projects.filter((p) => p.confirmed);

  const formFields: ApplicationFormField[] = [];
  const profileReadinessGaps: string[] = [];

  if (profile.personalConfirmed && profile.fullName.trim()) {
    formFields.push({
      label: "Full Name",
      value: profile.fullName.trim(),
      source: "confirmed_profile",
    });
  } else {
    profileReadinessGaps.push("Confirmed full name missing in Resume & Profile.");
  }

  if (profile.personalConfirmed && profile.email.trim()) {
    formFields.push({
      label: "Email",
      value: profile.email.trim(),
      source: "confirmed_profile",
    });
  } else {
    profileReadinessGaps.push("Confirmed email address missing in Resume & Profile.");
  }

  if (profile.personalConfirmed && profile.phone.trim()) {
    formFields.push({
      label: "Phone",
      value: profile.phone.trim(),
      source: "confirmed_profile",
    });
  }

  if (profile.personalConfirmed && profile.currentLocation.trim()) {
    formFields.push({
      label: "Current Location",
      value: profile.currentLocation.trim(),
      source: "confirmed_profile",
    });
  } else {
    profileReadinessGaps.push("Current city/location in India is not confirmed.");
  }

  if (profile.linkedinUrl.trim()) {
    formFields.push({
      label: "LinkedIn",
      value: profile.linkedinUrl.trim(),
      source: "confirmed_profile",
    });
  }
  if (profile.githubUrl.trim()) {
    formFields.push({
      label: "GitHub",
      value: profile.githubUrl.trim(),
      source: "confirmed_profile",
    });
  }
  if (profile.portfolioUrl.trim()) {
    formFields.push({
      label: "Portfolio",
      value: profile.portfolioUrl.trim(),
      source: "confirmed_profile",
    });
  }

  if (profile.experienceConfirmed && profile.yearsExperience !== null) {
    formFields.push({
      label: "Professional Experience",
      value:
        profile.yearsExperience === 0 && profile.identifiesAsFresher
          ? "0 years (Fresher / Recent Graduate)"
          : `${profile.yearsExperience} year${profile.yearsExperience === 1 ? "" : "s"}`,
      source: "confirmed_profile",
    });
  } else {
    profileReadinessGaps.push("Confirm years of professional experience in Resume & Profile.");
  }

  if (confirmedEdu.length > 0) {
    const primary = confirmedEdu[0];
    formFields.push({
      label: "Highest Education",
      value: [primary.degree, primary.institution, primary.graduationYear, primary.gradeOrCgpa ? `Grade: ${primary.gradeOrCgpa}` : ""]
        .filter(Boolean)
        .join(" • "),
      source: "confirmed_profile",
    });
  } else {
    profileReadinessGaps.push("No confirmed education record yet.");
  }

  if (confirmedSkills.length > 0) {
    formFields.push({
      label: "Confirmed Skills",
      value: confirmedSkills
        .map((s) => (s.proficiency ? `${s.name} (${s.proficiency})` : s.name))
        .join(", "),
      source: "confirmed_profile",
    });
  }

  if (confirmedExp.length > 0) {
    const latest = confirmedExp[0];
    formFields.push({
      label: "Recent Experience",
      value: `${latest.jobTitle} at ${latest.company}${latest.duration ? ` (${latest.duration})` : ""}`,
      source: "confirmed_profile",
    });
  }

  if (confirmedProjects.length > 0) {
    const topProj = confirmedProjects[0];
    formFields.push({
      label: "Key Project",
      value: `${topProj.name}${topProj.technologies.length ? ` [${topProj.technologies.join(", ")}]` : ""}${topProj.githubUrl ? ` — ${topProj.githubUrl}` : ""}`,
      source: "confirmed_profile",
    });
  }

  const officialDestinationUrl =
    opportunity.officialApplicationUrl ||
    opportunity.companyCareerUrl ||
    opportunity.originalAnnouncementUrl;

  const destinationStatusNote = opportunity.destinationCheckedAt
    ? `Destination last HTTP-checked on ${new Date(
        opportunity.destinationCheckedAt
      ).toLocaleString()} (HTTP ${opportunity.destinationHttpStatus ?? "N/A"}).`
    : `Official ${opportunity.originalPlatform.replace("_", " ")} listing destination; run Re-verify before applying to confirm current HTTP status.`;

  // Honest recruiter status: never fabricate contacts
  const recruiterContacts: ApplicationPrepPack["recruiterContacts"] = [];
  const recruiterStatusNote = opportunity.authorHandle
    ? `Announcement mentions @${opportunity.authorHandle} (${opportunity.originalPlatform}), but no independently verified corporate email was found. KOKOMI never fabricates recruiter contacts.`
    : `No publicly verified recruiter email was present in ${opportunity.company}'s listing metadata. Submit via the verified official application destination directly.`;

  const candidateName = profile.fullName.trim() || "[Your Confirmed Name]";
  const matchedSummary =
    opportunity.matchedSkills.length > 0
      ? `My confirmed technical skills match your listed stack (${opportunity.matchedSkills.join(", ")}).`
      : `My confirmed background aligns with the ${opportunity.title} requirements.`;

  const projectLine =
    confirmedProjects.length > 0
      ? `\nNotably, I built ${confirmedProjects[0].name}${
          confirmedProjects[0].technologies.length
            ? ` using ${confirmedProjects[0].technologies.slice(0, 4).join(", ")}`
            : ""
        }${confirmedProjects[0].description ? ` — ${confirmedProjects[0].description.slice(0, 160)}` : ""}.`
      : "";

  const linksBlock = [
    profile.githubUrl ? `GitHub: ${profile.githubUrl}` : "",
    profile.linkedinUrl ? `LinkedIn: ${profile.linkedinUrl}` : "",
    profile.portfolioUrl ? `Portfolio: ${profile.portfolioUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const tailoredEmailSubject = `Application: ${opportunity.title} — ${candidateName}`;
  const tailoredEmailBody = `Dear ${opportunity.company} Hiring Team,

I am writing to express my interest in the ${opportunity.title} position${
    opportunity.location && opportunity.location !== "Unspecified"
      ? ` (${opportunity.location})`
      : ""
  } found via ${opportunity.company}'s verified listing.

${matchedSummary}${projectLine}${
    confirmedEdu.length > 0
      ? `\nAcademic background: ${confirmedEdu[0].degree} at ${confirmedEdu[0].institution}${
          confirmedEdu[0].graduationYear ? ` (${confirmedEdu[0].graduationYear})` : ""
        }.`
      : ""
  }

I have reviewed the eligibility criteria and would welcome the opportunity to discuss how I can contribute.
${linksBlock ? `\n${linksBlock}` : ""}

Best regards,
${candidateName}${profile.email ? `\n${profile.email}` : ""}`;

  const interviewPrepChecklist: InterviewPrepTopic[] = [];
  for (const missing of opportunity.missingSkills.slice(0, 4)) {
    interviewPrepChecklist.push({
      topic: `Review fundamentals of ${missing}`,
      reason: `Listed in ${opportunity.company}'s requirements, not currently confirmed in your profile.`,
    });
  }
  for (const matched of opportunity.matchedSkills.slice(0, 3)) {
    interviewPrepChecklist.push({
      topic: `Prepare concrete examples using ${matched}`,
      reason: `Core overlapping requirement between your confirmed profile and the role.`,
    });
  }
  if (confirmedProjects.length > 0) {
    interviewPrepChecklist.push({
      topic: `Walkthrough architecture of "${confirmedProjects[0].name}"`,
      reason: `Be ready to explain trade-offs, bottlenecks, and code structure in depth.`,
    });
  }
  if (interviewPrepChecklist.length === 0) {
    interviewPrepChecklist.push({
      topic: `Review ${opportunity.title} role responsibilities`,
      reason: `Map each core requirement in the description to a concrete confirmed example.`,
    });
  }

  return {
    opportunityId: opportunity.id,
    eligibilityVerdict: opportunity.eligibility.verdict,
    whyItMatches: [
      ...opportunity.relevanceReasons,
      ...opportunity.eligibility.matchedCriteria,
    ],
    missingRequirements: [
      ...opportunity.missingSkills.map((s) => `Unconfirmed/missing skill: ${s}`),
      ...opportunity.eligibility.missingProfileData,
    ],
    officialDestinationUrl,
    destinationStatusNote,
    recruiterContacts,
    recruiterStatusNote,
    formFields,
    profileReadinessGaps,
    tailoredEmailSubject,
    tailoredEmailBody,
    interviewPrepChecklist,
  };
}
