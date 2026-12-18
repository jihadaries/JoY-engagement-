export const SECURITY_HEADERS: Record<string, string> = {
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
};

export function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

export const errors = {
  badRequest: (detail?: unknown) => json({ error: "invalid", ...(detail ? { detail } : {}) }, 400),
  notFound: () => json({ error: "not_found" }, 404),
  forbidden: () => json({ error: "forbidden" }, 403),
  tooMany: () => json({ error: "rate_limited" }, 429, { "Retry-After": "60" }),
  conflict: (data: unknown) => json({ error: "conflict", ...((data as object) ?? {}) }, 409),
  server: () => json({ error: "server_error" }, 500),
};

const MAX_BODY = 64 * 1024;

/** Parse a JSON body with a size cap. Returns undefined on any problem. */
export async function readJson<T = unknown>(request: Request, max = MAX_BODY): Promise<T | undefined> {
  const type = request.headers.get("Content-Type") ?? "";
  if (!type.includes("application/json")) return undefined;
  const text = await request.text();
  if (text.length > max) return undefined;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined;
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function clientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") ?? "local";
}
