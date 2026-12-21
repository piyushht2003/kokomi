export const INVALID_LINKEDIN_URL_ERROR =
  "Please paste a valid LinkedIn job posting URL.";

export function isLinkedInHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === "linkedin.com" || /^(?:www|[a-z]{2,3})\.linkedin\.com$/.test(h);
}

export function isShortLinkedInHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === "lnkd.in" || h === "www.lnkd.in";
}

export function parseLinkedInJobUrlParts(parsed: URL): {
  jobId: string | null;
  reasonIfInvalid?: string;
} {
  const host = parsed.hostname.toLowerCase();
  if (!isLinkedInHost(host)) {
    return {
      jobId: null,
      reasonIfInvalid: "URL does not belong to linkedin.com.",
    };
  }

  const path = parsed.pathname.toLowerCase();
  if (
    path.startsWith("/in/") ||
    path.startsWith("/pub/") ||
    path.startsWith("/profile/")
  ) {
    return {
      jobId: null,
      reasonIfInvalid:
        "LinkedIn profile URLs are not accepted here. Paste a LinkedIn job posting URL (/jobs/view/...).",
    };
  }

  if (path.startsWith("/company/") || path.startsWith("/school/")) {
    return {
      jobId: null,
      reasonIfInvalid:
        "LinkedIn company pages are not job postings. Paste a specific LinkedIn job posting URL.",
    };
  }

  const viewMatch = parsed.pathname.match(
    /\/(?:comm\/)?jobs\/view\/(?:[^/?#]*?-)?(\d{6,15})(?:\/|$)/i
  );
  if (viewMatch?.[1]) {
    return { jobId: viewMatch[1] };
  }

  if (/^\/jobs\/(?:search|search-results|collections)/i.test(path)) {
    const currentJobId = parsed.searchParams.get("currentJobId")?.trim() || "";
    if (/^\d{6,15}$/.test(currentJobId)) {
      return { jobId: currentJobId };
    }
    return {
      jobId: null,
      reasonIfInvalid:
        "LinkedIn search URLs require a specific selected job (currentJobId).",
    };
  }

  return {
    jobId: null,
    reasonIfInvalid:
      "Unsupported LinkedIn path. Use a /jobs/view/... URL or a /jobs/search/... URL with currentJobId.",
  };
}

export function validateLinkedInJobUrlSync(
  rawInput: string
):
  | {
      valid: true;
      canonicalUrl: string;
      linkedinJobId: string;
      needsRedirectCheck: boolean;
    }
  | { valid: false; error: typeof INVALID_LINKEDIN_URL_ERROR; reason: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: INVALID_LINKEDIN_URL_ERROR,
      reason: "No URL provided.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: INVALID_LINKEDIN_URL_ERROR,
      reason: "Invalid URL format.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      error: INVALID_LINKEDIN_URL_ERROR,
      reason: `Unsafe protocol (${parsed.protocol}) rejected.`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: INVALID_LINKEDIN_URL_ERROR,
      reason: "Embedded URL credentials are not allowed.",
    };
  }

  if (isShortLinkedInHost(parsed.hostname)) {
    return {
      valid: true,
      canonicalUrl: parsed.toString(),
      linkedinJobId: "",
      needsRedirectCheck: true,
    };
  }

  const parsedParts = parseLinkedInJobUrlParts(parsed);
  if (!parsedParts.jobId) {
    return {
      valid: false,
      error: INVALID_LINKEDIN_URL_ERROR,
      reason: parsedParts.reasonIfInvalid || "Invalid LinkedIn job posting path.",
    };
  }

  return {
    valid: true,
    canonicalUrl: `https://www.linkedin.com/jobs/view/${parsedParts.jobId}/`,
    linkedinJobId: parsedParts.jobId,
    needsRedirectCheck: false,
  };
}
