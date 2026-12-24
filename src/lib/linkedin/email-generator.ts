import type {
  CandidateProfile,
  EmailConfidenceLabel,
  LinkedInDiscoveredRecruiter,
  LinkedInGeneratedEmailDraft,
  LinkedInIntelligenceReport,
} from "@/types/kokomi";

export function generateLinkedInRecruiterEmail(params: {
  report: LinkedInIntelligenceReport;
  profile: CandidateProfile;
  tone?: "concise" | "professional" | "short" | "warm";
  recruiterOverride?: LinkedInDiscoveredRecruiter | null;
}): LinkedInGeneratedEmailDraft {
  const { report, profile, tone = "concise", recruiterOverride } = params;
  const recruiter = recruiterOverride ?? report.recruiters[0] ?? null;

  const matchingEmail = recruiter ? report.emails.find(
    (e) => !e.isGenericInbox && e.recruiterName.toLowerCase() === recruiter.name.toLowerCase()
      && e.confidenceLabel === 'Verified public source'
  ) : undefined;

  const fallbackEmail =
    matchingEmail ||
    report.emails.find((e) => e.isGenericInbox && e.confidenceLabel === 'Verified public source') ||
    null;

  const recipientEmail =
    fallbackEmail
      ? fallbackEmail.email
      : "";
  const recipientConfidence: EmailConfidenceLabel =
    fallbackEmail?.confidenceLabel ?? "Unavailable";
  const recipientSource = fallbackEmail
    ? [fallbackEmail.sourceName, fallbackEmail.sourceUrl, fallbackEmail.mailboxVerificationNote].filter(Boolean).join(" · ")
    : "No publicly disclosed email address was found for this recruiter or role.";

  const candidateName = profile.fullName.trim() || "[Your Confirmed Name]";
  const salutationName = recruiter?.name && !fallbackEmail?.isGenericInbox
    ? recruiter.name
    : `${report.overview.company} Hiring Team`;

  const confirmedSkills = profile.skills.filter((s) => s.confirmed);
  const confirmedProjects = profile.projects.filter((p) => p.confirmed);
  const confirmedExp = profile.experience.filter((e) => e.confirmed);
  const confirmedEdu = profile.education.filter((e) => e.confirmed);

  const matched = confirmedSkills.map((skill) => skill.name).filter((name) =>
    report.compatibility.matchedSkills.some((skill) => skill.toLowerCase() === name.toLowerCase())
  ).slice(0, 5);
  const relevance = (technologies: string[]) => technologies.filter((tech) =>
    matched.some((name) => name.toLowerCase() === tech.toLowerCase())).length;
  confirmedProjects.sort((a, b) => relevance(b.technologies) - relevance(a.technologies));

  const roleRef = report.overview.title;
  const companyRef = report.overview.company;

  const experience = confirmedExp[0];
  const project = confirmedProjects[0];
  const education = confirmedEdu[0];
  const evidence = [
    matched.length ? `I work with ${matched.join(", ")}.` : "",
    project ? `I built ${project.name}${project.technologies.length ? " using " + project.technologies.slice(0, 4).join(", ") : ""}.` : "",
    experience ? `My experience includes working as ${experience.jobTitle} at ${experience.company}.` : "",
    !project && !experience && education ? `My academic background is in ${education.degree} at ${education.institution}.` : "",
  ].filter(Boolean);
  const supportingText = evidence.slice(0, tone === "short" ? 1 : 3).join(" ");

  const linksBlock = [
    profile.githubUrl ? `GitHub: ${profile.githubUrl}` : "",
    profile.linkedinUrl ? `LinkedIn: ${profile.linkedinUrl}` : "",
    profile.portfolioUrl ? `Portfolio: ${profile.portfolioUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const subject =
    tone === "short"
      ? `${roleRef} Inquiry — ${candidateName}`
      : `Application for ${roleRef} at ${companyRef} — ${candidateName}`;

  const greeting = tone === "professional" ? "Dear" : "Hi";
  const opening = tone === "warm"
    ? `I spotted the ${roleRef} opening at ${companyRef} and wanted to introduce myself.`
    : `I’m interested in the ${roleRef} position at ${companyRef}.`;
  const body = [
    `${greeting} ${salutationName},`,
    opening,
    supportingText,
    tone === "short" ? "Could we discuss the role?" : "I’d appreciate the chance to discuss how I could contribute to the team.",
    [tone === "professional" ? "Sincerely," : "Best,", candidateName, profile.email, linksBlock].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");

  return {
    subject,
    body,
    recipientEmail,
    recipientName: salutationName,
    recipientConfidence,
    recipientSource,
    tone,
  };
}
