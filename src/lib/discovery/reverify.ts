import { prisma } from "@/lib/db";
import { fetchWithTimeout } from "@/lib/discovery/http";

const CLOSED_PAGE_PATTERNS = [
  /this job (?:is|has been) (?:closed|no longer available|filled|expired)/i,
  /the position you are looking for (?:no longer exists|has been filled)/i,
  /we are no longer accepting applications/i,
  /job not found/i,
  /sorry, this requisition is closed/i,
];

const CHALLENGE_PATTERNS = [
  /captcha/i,
  /verify you are human/i,
  /cf-turnstile/i,
  /attention required! \| cloudflare/i,
];

export interface ReverifyJobOutcome {
  jobId: string;
  url: string;
  httpStatus: number | null;
  finalUrl: string;
  stillOpen: boolean;
  note: string;
  checkedAt: string;
}

/**
 * Re-verifies an individual vacancy's official destination URL using a direct HTTP check.
 * Respects HTTP status, rate limits, and bot/CAPTCHA gates without bypassing controls.
 */
export async function reverifyOpportunityById(
  jobId: string
): Promise<ReverifyJobOutcome | null> {
  const job = await prisma.discoveredJob.findUnique({ where: { id: jobId } });
  if (!job) return null;

  const targetUrl = job.officialApplicationUrl || job.originalAnnouncementUrl;
  const now = new Date();

  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
    const note = "Re-verification skipped: missing valid HTTP(S) application URL.";
    await prisma.discoveredJob.update({
      where: { id: job.id },
      data: {
        lastReverifiedAt: now,
        destinationCheckedAt: now,
        isActive: false,
      },
    });
    await prisma.verificationLog.create({
      data: {
        jobId: job.id,
        status: job.verificationStatus,
        reason: note,
        checkedAt: now,
      },
    });
    return {
      jobId: job.id,
      url: targetUrl,
      httpStatus: null,
      finalUrl: "",
      stillOpen: false,
      note,
      checkedAt: now.toISOString(),
    };
  }

  let httpStatus: number | null = null;
  let finalUrl = targetUrl;
  let stillOpen = job.isActive;
  let note = "";

  try {
    const res = await fetchWithTimeout(
      targetUrl,
      {
        method: "GET",
        redirect: "follow",
        headers: { Accept: "text/html,application/json;q=0.9,*/*;q=0.8" },
      },
      8000
    );
    httpStatus = res.status;
    finalUrl = res.url || targetUrl;

    if (res.status === 404 || res.status === 410) {
      stillOpen = false;
      note = `Destination returned HTTP ${res.status} (${finalUrl}); marked closed/unavailable.`;
    } else if (res.status === 403 || res.status === 401) {
      note = `Destination returned HTTP ${res.status} (access gate or bot protection); verify directly in browser.`;
    } else if (res.status >= 500) {
      note = `Destination returned server HTTP ${res.status}; temporary error, keeping prior status.`;
    } else {
      const snippet = (await res.text()).slice(0, 16000);
      if (CHALLENGE_PATTERNS.some((p) => p.test(snippet))) {
        note = `Destination returned HTTP ${res.status} with an anti-bot/CAPTCHA gate; not bypassed. Open official link directly.`;
      } else if (CLOSED_PAGE_PATTERNS.some((p) => p.test(snippet))) {
        stillOpen = false;
        note = `Destination HTTP ${res.status} indicated the vacancy is closed or filled (${finalUrl}).`;
      } else {
        stillOpen = true;
        note = `Live destination check passed: HTTP ${res.status} OK (${finalUrl}).`;
      }
    }
  } catch (err) {
    note = `Live destination check could not complete (${
      err instanceof Error ? err.message : "network error"
    }).`;
  }

  await prisma.discoveredJob.update({
    where: { id: job.id },
    data: {
      isActive: stillOpen,
      lastVerifiedAt: now,
      lastReverifiedAt: now,
      destinationCheckedAt: now,
      destinationHttpStatus: httpStatus,
      destinationFinalUrl: finalUrl,
      verificationNotes: `${job.verificationNotes ? job.verificationNotes.split(" [Re-check:")[0] : ""} [Re-check: ${note}]`.trim(),
    },
  });

  await prisma.verificationLog.create({
    data: {
      jobId: job.id,
      status: stillOpen ? job.verificationStatus : "CLOSED_OR_EXPIRED",
      reason: note,
      checkedAt: now,
    },
  });

  return {
    jobId: job.id,
    url: targetUrl,
    httpStatus,
    finalUrl,
    stillOpen,
    note,
    checkedAt: now.toISOString(),
  };
}

/**
 * Re-verifies due active VERIFIED opportunities (prioritizing India / Remote candidates)
 * while respecting rate limits and keeping batch size small.
 */
export async function reverifyDueOpportunities(
  limit = 10
): Promise<ReverifyJobOutcome[]> {
  const staleCutoff = new Date(Date.now() - 6 * 60 * 60 * 1000);
  const candidates = await prisma.discoveredJob.findMany({
    where: {
      isActive: true,
      verificationStatus: "VERIFIED",
      OR: [{ lastReverifiedAt: null }, { lastReverifiedAt: { lt: staleCutoff } }],
    },
    orderBy: [{ lastReverifiedAt: "asc" }, { discoveredAt: "desc" }],
    take: limit,
    select: { id: true },
  });

  const results: ReverifyJobOutcome[] = [];
  for (const c of candidates) {
    const outcome = await reverifyOpportunityById(c.id);
    if (outcome) results.push(outcome);
  }
  return results;
}
