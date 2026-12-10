import type {
  CandidateProfile,
  EmailTone,
  JobListing,
  RecruiterContact,
} from "@/types/kokomi";

export interface MatchAnalysis {
  score: number;
  hasProfileSkills: boolean;
  matchedRequired: string[];
  matchedPreferred: string[];
  unconfirmedMatched: string[];
  missingRequired: string[];
  missingPreferred: string[];
  explanation: string;
}

function normalizeSkill(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Computes an explainable match percentage and skill breakdown between
 * confirmed candidate profile skills and a job listing.
 */
export function analyzeJobMatch(
  job: JobListing,
  profile: CandidateProfile
): MatchAnalysis {
  const confirmedSkills = profile.skills.filter((skill) => skill.confirmed);
  const hasProfileSkills = confirmedSkills.length > 0;

  const confirmedSet = new Set(
    confirmedSkills.map((skill) => normalizeSkill(skill.name))
  );
  const unconfirmedSet = new Set(
    profile.skills
      .filter((skill) => !skill.confirmed)
      .map((skill) => normalizeSkill(skill.name))
  );

  const matchedRequired: string[] = [];
  const missingRequired: string[] = [];
  const matchedPreferred: string[] = [];
  const missingPreferred: string[] = [];
  const unconfirmedMatched: string[] = [];

  for (const skill of job.requiredSkills) {
    const key = normalizeSkill(skill);
    if (confirmedSet.has(key)) {
      matchedRequired.push(skill);
    } else {
      if (unconfirmedSet.has(key)) {
        unconfirmedMatched.push(skill);
      }
      missingRequired.push(skill);
    }
  }

  for (const skill of job.preferredSkills) {
    const key = normalizeSkill(skill);
    if (confirmedSet.has(key)) {
      matchedPreferred.push(skill);
    } else {
      if (unconfirmedSet.has(key)) {
        unconfirmedMatched.push(skill);
      }
      missingPreferred.push(skill);
    }
  }

  if (!hasProfileSkills && profile.skills.length === 0) {
    return {
      score: 0,
      hasProfileSkills: false,
      matchedRequired: [],
      matchedPreferred: [],
      unconfirmedMatched: [],
      missingRequired: [...job.requiredSkills],
      missingPreferred: [...job.preferredSkills],
      explanation:
        "Upload your resume and confirm your skills in Resume & Profile to calculate your match score.",
    };
  }

  const reqTotal = Math.max(job.requiredSkills.length, 1);
  const prefTotal = Math.max(job.preferredSkills.length, 1);

  const reqRatio = matchedRequired.length / reqTotal;
  const prefRatio =
    job.preferredSkills.length > 0 ? matchedPreferred.length / prefTotal : 1;

  const rawScore = Math.round((reqRatio * 0.78 + prefRatio * 0.22) * 100);
  const score = hasProfileSkills ? Math.max(15, Math.min(98, rawScore)) : 0;

  const parts: string[] = [];
  if (matchedRequired.length > 0) {
    parts.push(
      `Matches ${matchedRequired.length} of ${job.requiredSkills.length} confirmed core requirements (${matchedRequired
        .slice(0, 3)
        .join(", ")}${matchedRequired.length > 3 ? ", …" : ""})`
    );
  } else if (!hasProfileSkills) {
    parts.push("No confirmed skills yet");
  }

  if (missingRequired.length > 0 && hasProfileSkills) {
    parts.push(
      `Missing core skill${missingRequired.length > 1 ? "s" : ""}: ${missingRequired.join(", ")}`
    );
  } else if (missingPreferred.length > 0 && hasProfileSkills) {
    parts.push(`Nice-to-have gaps: ${missingPreferred.join(", ")}`);
  } else if (hasProfileSkills) {
    parts.push("Full coverage across core and preferred skills");
  }

  if (unconfirmedMatched.length > 0) {
    parts.push(
      `${unconfirmedMatched.length} extracted skill${unconfirmedMatched.length > 1 ? "s" : ""} (${unconfirmedMatched.join(", ")}) awaiting confirmation in Resume & Profile`
    );
  }

  return {
    score,
    hasProfileSkills,
    matchedRequired,
    matchedPreferred,
    unconfirmedMatched,
    missingRequired,
    missingPreferred,
    explanation: parts.join(". ") + ".",
  };
}

/**
 * Generates an editable outreach draft grounded in confirmed candidate profile
 * data and matched skills.
 */
export function generatePersonalizedEmail(
  job: JobListing,
  recruiter: RecruiterContact | undefined,
  profile: CandidateProfile,
  tone: EmailTone,
  signature: string
): { subject: string; body: string } {
  const analysis = analyzeJobMatch(job, profile);
  const firstName = recruiter?.name.split(" ")[0] ?? "there";
  const topSkills = analysis.matchedRequired.slice(0, 3).join(", ");
  const recentExp =
    profile.experience.find((e) => e.confirmed) ?? profile.experience[0];
  const candidateName = profile.fullName.trim() || "Candidate";
  const candidateFirst = candidateName.split(" ")[0] || candidateName;
  const portfolioLine = profile.portfolioUrl
    ? `\n- Portfolio: ${profile.portfolioUrl}`
    : "";
  const githubLine = profile.githubUrl
    ? `\n- GitHub: ${profile.githubUrl}`
    : "";
  const linksBlock =
    portfolioLine || githubLine
      ? `\nRelevant links:${portfolioLine}${githubLine}\n`
      : "";
  const expSummary = recentExp
    ? `Most recently as ${recentExp.jobTitle || profile.headline || "an engineer"} at ${recentExp.company}, `
    : "";
  const expYearsText =
    profile.yearsExperience !== null && profile.yearsExperience > 0
      ? `${profile.yearsExperience}+ years `
      : "";

  if (tone === "technical") {
    return {
      subject: `${job.title} at ${job.company} — ${topSkills || candidateName}`,
      body: `Hi ${firstName},

I noticed ${job.company} is hiring for ${job.title} and wanted to reach out directly.

${job.matchHighlight} ${expSummary}I have built production experience across ${topSkills || "modern web engineering"}.

${analysis.missingRequired.length > 0 ? `While my day-to-day focus hasn't centered on ${analysis.missingRequired[0]}, I have strong foundations across the rest of your stack and ramp quickly on adjacent tools.` : `My background maps directly onto your core stack (${topSkills}).`}
${linksBlock}
Would you be open to a brief 15-minute chat this week to see if my experience fits what the team needs?

${signature || `Best,\n${candidateFirst}`}`,
    };
  }

  if (tone === "warm") {
    return {
      subject: `Excited about ${job.title} at ${job.company}`,
      body: `Hi ${firstName},

Hope your week is going well. I've been following ${job.company}'s work closely — especially ${job.companySummary.toLowerCase().replace(/\.$/, "")} — and was excited to see the ${job.title} opening.

Over the past ${expYearsText || "several years, "}I've focused on building thoughtful software using ${topSkills || "modern product engineering tools"}.${recentExp ? ` At ${recentExp.company}, ${recentExp.responsibilities[0]?.toLowerCase() ?? "I contributed to core product delivery"}.` : ""}

I'd love to connect briefly if you're currently reviewing candidates for the team.

Warm regards,
${signature || candidateName}${profile.portfolioUrl ? `\n${profile.portfolioUrl}` : ""}`,
    };
  }

  return {
    subject: `${job.title} application — ${candidateName}`,
    body: `Hi ${firstName},

I'm reaching out regarding the ${job.title} role at ${job.company}.

With ${expYearsText || ""}experience building software (${topSkills || "TypeScript, React, Next.js"}), my background aligns closely with what your team is looking for — particularly around ${job.matchHighlight.charAt(0).toLowerCase() + job.matchHighlight.slice(1)}
${linksBlock}
Happy to share any additional context if helpful. Thanks for your time!

${signature || `Best,\n${candidateName}`}`,
  };
}
