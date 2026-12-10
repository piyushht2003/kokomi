export class RateLimitError extends Error {
  constructor(
    message: string,
    public readonly resetAt: Date
  ) {
    super(message);
    this.name = "RateLimitError";
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 9000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "User-Agent": "KOKOMI-Personal-Discovery/1.0",
        ...(init.headers ?? {}),
      },
    });

    if (response.status === 429) {
      const retryAfter = response.headers.get("retry-after");
      const seconds = retryAfter ? Number(retryAfter) : 120;
      const resetAt = new Date(
        Date.now() + (Number.isFinite(seconds) ? seconds : 120) * 1000
      );
      throw new RateLimitError(
        `Rate limited (HTTP 429). Retry after ${resetAt.toISOString()}.`,
        resetAt
      );
    }

    return response;
  } finally {
    clearTimeout(timer);
  }
}
