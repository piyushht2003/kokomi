/**
 * Formats long job or social URLs (such as LinkedIn search URLs with lengthy
 * tracking parameters) into concise, human-readable labels while preserving the
 * full original URL for href links and verification.
 */
export function formatCompactUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

    if (host.includes("linkedin.com")) {
      const currentJobId = parsed.searchParams.get("currentJobId");
      const viewMatch = parsed.pathname.match(/\/jobs\/view\/(\d+)/i);
      const jobId = currentJobId || viewMatch?.[1];
      if (jobId) {
        return `linkedin.com/jobs · #${jobId}`;
      }
      if (parsed.pathname.includes("/jobs")) {
        return "linkedin.com/jobs";
      }
    }

    const cleanPath = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
    const candidate = `${host}${cleanPath}`;
    if (candidate.length <= 42) {
      return candidate;
    }
    return `${candidate.slice(0, 39)}...`;
  } catch {
    return trimmed.length <= 42 ? trimmed : `${trimmed.slice(0, 39)}...`;
  }
}

export function extractDomainLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "link";
  }
}
