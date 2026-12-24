import type { ChatConversationContext } from "../../types/kokomi";

export type ChatIntent =
  | "inspect" | "eligibility" | "recruiter" | "next_recruiter" | "email"
  | "email_lookup" | "interview" | "search" | "compare" | "trust" | "apply"
  | "track" | "general";

export const CHAT_ACTIONS = ["message", "paste_url", "resume_attached", "confirm_onboarding",
  "find_recruiter", "draft_email", "interview_prep", "track_application"] as const;
type Action = typeof CHAT_ACTIONS[number];

export function classifyChatIntent(text: string, action?: Action, context?: ChatConversationContext): ChatIntent {
  const actions: Partial<Record<Action, ChatIntent>> = {
    paste_url: "inspect", find_recruiter: "recruiter", draft_email: "email",
    interview_prep: "interview", track_application: "track",
  };
  if (action && actions[action]) return actions[action]!;
  const t = text.toLowerCase().trim();
  if (context?.lastDraftedEmail && /\b(shorter|more professional|warmer|more concise)\b/.test(t)) return 'email';
  if (/^(what (is|are)|how does|explain) (a |an )?(recruiter|interview|eligibility|job search)(\?|\.?$| work)/.test(t)) return 'general';
  if (context?.focusedLinkedinJobId && /^(email|e-mail|their contact|contact details)[?.! ]*$/.test(t)) return "email_lookup";
  if (/\b(another|other|different|next|someone else|somebody else)\b/.test(t) &&
      /\b(recruiter|contact|someone|somebody|person|company)\b/.test(t)) return "next_recruiter";
  if (/\b(compare|comparison)\b/.test(t) && /\b(jobs?|roles?|opportunities|first|second|1|2)\b/.test(t)) return "compare";
  if (/\b(draft|write|compose|generate|rewrite|shorten)\b/.test(t) &&
      /\b(email|outreach|cover letter)\b/.test(t) ||
      /\b(shorter|more professional|warmer)\b.*\b(email|draft)\b/.test(t)) return "email";
  if (/\b(their email|his email|her email|email id|email address|company email|careers email|find.*email|recruiter.?s email)\b/.test(t)) return "email_lookup";
  if (/\b(interview|study plan)\b/.test(t) && /\b(prepare|prep|practice|questions|help)\b/.test(t)) return "interview";
  if (/\b(eligible|eligibility|qualify|qualification|skill gaps?|missing skills?)\b/.test(t) ||
      /\b(experience|education|graduation) requirements?\b/.test(t)) return "eligibility";
  if (/\b(recruiter|hiring manager|who is hiring|contact info)\b/.test(t)) return "recruiter";
  if (/\b(trustworthy|legitimate|reputation|reviews?|scam|company trust)\b/.test(t) &&
      /\b(company|job|role|vacancy|this|it)\b/.test(t)) return "trust";
  if (/\b(help me apply|how to apply|apply now)\b/.test(t)) return "apply";
  if (/\b(track.*(job|application|this|that)|save application|already applied|i applied|i submitted)\b/.test(t)) return "track";
  if (/\b(analy[sz]e|inspect|review|assess)\b.*\b(job|position|role|vacancy|this)\b/.test(t)) return "inspect";
  if (/\b(find|search|show|recommend|discover|look for|filter|narrow)\b.*\b(jobs?|roles?|opportunities|positions?|openings?)\b/.test(t) ||
      /^(remote only|exclude internships|no internships|full.time only)\b/.test(t) ||
      /^(remote|frontend|backend|fresher|graduate)\s+(jobs?|roles?|opportunities)\b/.test(t)) return "search";
  return "general";
}

/** Resolve only jobs actually shown or explicitly focused in this conversation. */
export function focusedJobReference(context: ChatConversationContext): string | undefined {
  return context.focusedJobId || context.lastShownJobIds?.[0] || undefined;
}

export function resolveConversationJobId(
  text: string, explicitId: string | undefined, context: ChatConversationContext
): string | undefined {
  if (explicitId) return explicitId;
  const ordinal = /\b(second|2nd|job 2)\b/i.test(text) ? 1
    : /\b(third|3rd|job 3)\b/i.test(text) ? 2
    : /\b(first|1st|job 1)\b/i.test(text) ? 0 : -1;
  if (ordinal >= 0) return context.lastShownJobIds?.[ordinal];
  return focusedJobReference(context);
}

