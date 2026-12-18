// Organizer authentication. Cloudflare Access sits in front of /admin and /api/admin and
// signs a JWT per request; we verify it again here (defence in depth) and check the
// email against ADMIN_EMAILS, so a misconfigured Access policy alone can't expose data.
import type { Env } from "./env";
import { fromBase64url } from "./tokens";

interface Jwk extends JsonWebKey {
  kid: string;
}
let jwksCache: { domain: string; at: number; keys: Jwk[] } | null = null;

async function getKeys(domain: string, force = false): Promise<Jwk[]> {
  if (!force && jwksCache && jwksCache.domain === domain && Date.now() - jwksCache.at < 10 * 60_000) return jwksCache.keys;
  const res = await fetch(`https://${domain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error("Could not fetch Access certificates");
  const body = (await res.json()) as { keys: Jwk[] };
  jwksCache = { domain, at: Date.now(), keys: body.keys };
  return body.keys;
}

function decodePart<T>(part: string): T {
  return JSON.parse(new TextDecoder().decode(fromBase64url(part))) as T;
}

export function allowedEmails(env: Env): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

function isLocalhost(request: Request): boolean {
  const host = new URL(request.url).hostname;
  return host === "localhost" || host === "127.0.0.1";
}

/** Returns the organizer's email, or null if the request is not from an allowed organizer. */
export async function authenticateOrganizer(request: Request, env: Env): Promise<string | null> {
  if (env.DEV_ADMIN_EMAIL && isLocalhost(request)) return env.DEV_ADMIN_EMAIL;

  const domain = env.ACCESS_TEAM_DOMAIN;
  const aud = env.ACCESS_AUD;
  const allowed = allowedEmails(env);
  if (!domain || !aud || allowed.size === 0) return null;

  const jwt = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!jwt) return null;
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;

  try {
    const header = decodePart<{ alg: string; kid: string }>(parts[0]);
    const payload = decodePart<{ aud: string | string[]; exp: number; nbf?: number; iss: string; email?: string }>(parts[1]);
    if (header.alg !== "RS256") return null;

    let keys = await getKeys(domain);
    let jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      keys = await getKeys(domain, true);
      jwk = keys.find((k) => k.kid === header.kid);
    }
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromBase64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!valid) return null;

    const now = Math.floor(Date.now() / 1000);
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!audiences.includes(aud)) return null;
    if (payload.exp <= now || (payload.nbf && payload.nbf > now + 60)) return null;
    if (payload.iss !== `https://${domain}`) return null;
    const email = payload.email?.toLowerCase();
    if (!email || !allowed.has(email)) return null;
    return email;
  } catch {
    return null;
  }
}
