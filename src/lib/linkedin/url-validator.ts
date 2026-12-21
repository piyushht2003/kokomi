import dns from "node:dns/promises";
import net from "node:net";
import {
  INVALID_LINKEDIN_URL_ERROR,
  isLinkedInHost,
  isShortLinkedInHost,
  parseLinkedInJobUrlParts,
  validateLinkedInJobUrlSync,
} from "@/lib/linkedin/client-url-check";

export {
  INVALID_LINKEDIN_URL_ERROR,
  isLinkedInHost,
  isShortLinkedInHost,
  parseLinkedInJobUrlParts,
  validateLinkedInJobUrlSync,
};

export type LinkedInUrlValidationResult =
  | {
      valid: true;
      originalUrl: string;
      resolvedUrl: string;
      canonicalUrl: string;
      linkedinJobId: string;
      wasShortened: boolean;
    }
  | {
      valid: false;
      error: typeof INVALID_LINKEDIN_URL_ERROR;
      reason: string;
    };

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase();
  const ver = net.isIP(cleaned);
  if (ver === 4) return isPrivateIpv4(cleaned);
  if (ver === 6) {
    if (cleaned === "::1" || cleaned === "::") return true;
    if (cleaned.startsWith("::ffff:")) {
      return isPrivateIpv4(cleaned.slice(7));
    }
    if (cleaned.startsWith("fc") || cleaned.startsWith("fd")) return true;
    if (/^fe[89ab]/.test(cleaned)) return true;
    return false;
  }
  return true;
}

/**
 * Prevents unsafe URL schemes, localhost/private IP literals, internal domains,
 * and DNS rebinding into private networks.
 */
export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Malformed URL.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsafe URL scheme (${parsed.protocol}) rejected.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error("Embedded credentials in URLs are not permitted.");
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    throw new Error("Local or internal hostnames are not permitted.");
  }

  if (net.isIP(host) !== 0) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Private or loopback IP addresses are not permitted.");
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true }).catch(() => []);
  if (records.length === 0) {
    throw new Error(`Could not resolve DNS for ${host}.`);
  }
  if (records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw new Error(`Resolved private network IP for ${host} — blocked.`);
  }

  return parsed;
}

/**
 * Full async validation with SSRF checks and safe redirect resolution for lnkd.in shortened links.
 */
export async function validateAndResolveLinkedInJobUrl(
  rawInput: string
): Promise<LinkedInUrlValidationResult> {
  const quick = validateLinkedInJobUrlSync(rawInput);
  if (!quick.valid) {
    return quick;
  }

  let currentUrl = rawInput.trim();
  let wasShortened = false;

  try {
    const initialParsed = await assertSafePublicUrl(currentUrl);

    if (isShortLinkedInHost(initialParsed.hostname)) {
      wasShortened = true;
      let hopUrl = initialParsed.toString();

      for (let hop = 0; hop < 3; hop++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        let res: Response;
        try {
          res = await fetch(hopUrl, {
            method: "GET",
            redirect: "manual",
            signal: controller.signal,
            headers: {
              "User-Agent": "KOKOMI-Personal-Assistant/1.0",
              Accept: "text/html",
            },
          });
        } finally {
          clearTimeout(timer);
        }

        const location = res.headers.get("location");
        if (res.status >= 300 && res.status < 400 && location) {
          const nextResolved = new URL(location, hopUrl).toString();
          const safeNext = await assertSafePublicUrl(nextResolved);
          hopUrl = safeNext.toString();
          if (isLinkedInHost(safeNext.hostname)) {
            currentUrl = hopUrl;
            break;
          }
          continue;
        }

        if (res.ok) {
          const html = await res.text();
          const interstitial = html.match(
            /href=["'](https:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/[^"']+)["']/i
          );
          if (interstitial?.[1]) {
            const safeNext = await assertSafePublicUrl(interstitial[1]);
            currentUrl = safeNext.toString();
            break;
          }
        }
        break;
      }
    }

    const finalParsed = await assertSafePublicUrl(currentUrl);
    const parts = parseLinkedInJobUrlParts(finalParsed);
    if (!parts.jobId) {
      return {
        valid: false,
        error: INVALID_LINKEDIN_URL_ERROR,
        reason:
          parts.reasonIfInvalid ||
          "Shortened link did not resolve to a specific LinkedIn job posting.",
      };
    }

    return {
      valid: true,
      originalUrl: rawInput.trim(),
      resolvedUrl: finalParsed.toString(),
      canonicalUrl: `https://www.linkedin.com/jobs/view/${parts.jobId}/`,
      linkedinJobId: parts.jobId,
      wasShortened,
    };
  } catch (err) {
    return {
      valid: false,
      error: INVALID_LINKEDIN_URL_ERROR,
      reason: err instanceof Error ? err.message : "Failed safe URL validation.",
    };
  }
}
