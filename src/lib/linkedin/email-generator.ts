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
    (recruiter ? report.emails.find((e) => !e.isGenericInbox && e.recruiterName.toLowerCase() === recruiter.name.toLowerCase()) : undefined) ||
    report.emails.find((e) => e.isGenericInbox) ||
    null;

  const recipientEmail =
    fallbackEmail && fallbackEmail.confidenceLabel !== "Unavailable"
      ? fallbackEmail.email
      : "";
  const recipientConfidence: EmailConfidenceLabel =
    fallbackEmail?.confidenceLabel ?? "Unavailable";
  const recipientSource = fallbackEmail
    ? `${fallbackEmail.sourceName} — ${fallbackEmail.mailboxVerificationNote}`
    : "No publicly disclosed email address was found for this recruiter or role.";

  const candidateName = profile.fullName.trim() || "[Your Confirmed Name]";
  const salutationName = recruiter?.name && !fallbackEmail?.isGenericInbox
    ? recruiter.name
    : `${report.overview.company} Hiring Team`;

  const confirmedSkills = profile.skills.filter((s) => s.confirmed);
  const confirmedProjects = profile.projects.filter((p) => p.confirmed);
  const confirmedExp = profile.experience.filter((e) => e.confirmed);
  const confirmedEdu = profile.education.filter((e) => e.confirmed);

  const matched =
    report.compatibility.matchedSkills.length > 0
      ? report.compatibility.matchedSkills.slice(0, 5)
      : confirmedSkills.slice(0, 4).map((s) => s.name);

  const roleRef = report.overview.title;
  const companyRef = report.overview.company;

  const expSummary =
    confirmedExp.length > 0
      ? `Most recently, I worked as ${confirmedExp[0].jobTitle} at ${confirmedExp[0].company}${
          confirmedExp[0].duration ? ` (${confirmedExp[0].duration})` : ""
        }.`
      : profile.experienceConfirmed && profile.yearsExperience === 0
        ? `I am a ${profile.identifiesAsFresher ? "recent graduate / fresher" : "software candidate"} ready to contribute.`
        : "";

  const projectSummary =
    confirmedProjects.length > 0
      ? `I also built ${confirmedProjects[0].name}${
          confirmedProjects[0].technologies.length > 0
            ? ` with ${confirmedProjects[0].technologies.slice(0, 4).join(", ")}`
            : ""
        }${confirmedProjects[0].githubUrl ? ` (${confirmedProjects[0].githubUrl})` : ""}.`
      : "";

  const eduSummary =
    confirmedEdu.length > 0
      ? `${confirmedEdu[0].degree} at ${confirmedEdu[0].institution}${
          confirmedEdu[0].graduationYear ? ` (${confirmedEdu[0].graduationYear})` : ""
        }`
      : "";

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

  let body: string;

  if (tone === "short") {
    body = `Hi ${salutationName},

I am applying for the ${roleRef} role at ${companyRef}. My confirmed background covers ${
      matched.length > 0 ? matched.join(", ") : "software development"
    }${expSummary ? `, and ${expSummary.charAt(0).toLowerCase()}${expSummary.slice(1)}` : "."}

Would welcome the chance to connect briefly.

Best,
${candidateName}${profile.email ? `\n${profile.email}` : ""}${linksBlock ? `\n${linksBlock}` : ""}`;
  } else if (tone === "professional") {
    body = `Dear ${salutationName},

I am writing to formally express my interest in the ${roleRef} opening at ${companyRef}${
      report.overview.location && report.overview.location !== "Unspecified"
        ? ` (${report.overview.location})`
        : ""
    }.

My confirmed technical skills match your requirements in ${
      matched.length > 0 ? matched.join(", ") : "core engineering"
    }. ${[expSummary, projectSummary].filter(Boolean).join(" ")}${
      eduSummary ? ` Academically, I hold a ${eduSummary}.` : ""
    }

Thank you for your time and consideration. I have attached my resume and would appreciate an opportunity to interview for this position.

Sincerely,
${candidateName}${profile.email ? `\n${profile.email}` : ""}${linksBlock ? `\n${linksBlock}` : ""}`;
  } else if (tone === "warm") {
    body = `Hi ${salutationName},

Hope your week is going well! I came across the ${roleRef} role at ${companyRef} and wanted to introduce myself directly.

I work with ${
      matched.length > 0 ? matched.join(", ") : "modern software tooling"
    }${projectSummary ? ` — ${projectSummary}` : "."} ${expSummary}

If the team is currently reviewing candidates, I would love to share my resume and learn more about what you are looking for.

Warm regards,
${candidateName}${profile.email ? `\n${profile.email}` : ""}${linksBlock ? `\n${linksBlock}` : ""}`;
  } else {
    body = `Dear ${salutationName},

I am reaching out regarding the ${roleRef} opportunity at ${companyRef}${
      report.overview.location && report.overview.location !== "Unspecified"
        ? ` (${report.overview.location})`
        : ""
    }.

My confirmed experience aligns with ${
      matched.length > 0 ? matched.join(", ") : "the listed stack"
    }. ${[expSummary, projectSummary].filter(Boolean).join(" ")}${
      eduSummary ? ` Education: ${eduSummary}.` : ""
    }

I would welcome the opportunity to discuss how I can contribute to ${companyRef}.
${linksBlock ? `\n${linksBlock}` : ""}

Best regards,
${candidateName}${profile.email ? `\n${profile.email}` : ""}`;
  }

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
