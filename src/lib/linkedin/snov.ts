type SnovPerson = { name: string; email: string };

let cachedToken: { value: string; expiresAt: number; clientId: string } | undefined;

async function snovToken(): Promise<string | null> {
  const clientId = process.env.SNOV_CLIENT_ID?.trim();
  const clientSecret = process.env.SNOV_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  if (cachedToken?.clientId === clientId && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }
  const response = await fetch("https://api.snov.io/v1/oauth/access_token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret }),
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!response.ok) return null;
  const data = await response.json() as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;
  cachedToken = {
    value: data.access_token,
    clientId,
    expiresAt: Date.now() + Math.max(0, (data.expires_in ?? 3600) - 60) * 1000,
  };
  return cachedToken.value;
}

/** Provider suggestions require independent public attribution before being called verified. */
export async function findSnovRecruiterEmails(names: string[], domain: string): Promise<SnovPerson[]> {
  const rows = names.slice(0, 2).flatMap((name) => {
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2 ? [{ first_name: parts[0], last_name: parts[parts.length - 1], domain }] : [];
  });
  if (!rows.length || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) return [];
  try {
    const token = await snovToken();
    if (!token) return [];
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    const start = await fetch("https://api.snov.io/v2/emails-by-domain-by-name/start", {
      method: "POST", headers, body: JSON.stringify({ rows }), signal: AbortSignal.timeout(6000), cache: "no-store",
    });
    if (!start.ok) return [];
    const task = await start.json() as { data?: { task_hash?: string } };
    if (!task.data?.task_hash) return [];
    const url = new URL("https://api.snov.io/v2/emails-by-domain-by-name/result");
    url.searchParams.set("task_hash", task.data.task_hash);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise((resolve) => setTimeout(resolve, 750));
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(6000), cache: "no-store" });
      if (!response.ok) return [];
      const result = await response.json() as {
        status?: string;
        data?: Array<{ people?: string; result?: Array<{
          email?: string; smtp_status?: string; is_valid_format?: boolean; is_disposable?: boolean; is_webmail?: boolean; is_gibberish?: boolean;
        }> }>;
      };
      if (result.status !== "completed") continue;
      return (result.data ?? []).flatMap((person) => {
        const row = person.result?.find((item) => item.email && item.is_valid_format !== false &&
          !item.is_disposable && !item.is_webmail && !item.is_gibberish && item.smtp_status !== "not_valid");
        return person.people && row?.email ? [{ name: person.people, email: row.email.toLowerCase().trim() }] : [];
      });
    }
  } catch {
    // Optional provider failures must not interrupt public-source discovery.
  }
  return [];
}
