import type { AttendeeInput, RsvpRecord } from "../shared/rsvp";
import type { InviteResponse } from "../shared/types";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: "not_found" | "conflict" | "invalid" | "rate_limited" | "network"; data?: any };

async function call<T>(method: string, path: string, body: unknown): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    return { ok: false, kind: "network" };
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (res.ok) return { ok: true, data: data as T };
  if (res.status === 404) return { ok: false, kind: "not_found" };
  if (res.status === 409) return { ok: false, kind: "conflict", data };
  if (res.status === 400) return { ok: false, kind: "invalid", data };
  if (res.status === 429) return { ok: false, kind: "rate_limited" };
  return { ok: false, kind: "network" };
}

export const loadInvite = (token: string) => call<InviteResponse>("POST", "/api/invite", { token });

export const submitRsvp = (args: { token: string; requestId: string; expectedVersion: number; attendance: "yes" | "no"; attendees: AttendeeInput[] }) =>
  call<{ rsvp: RsvpRecord }>("PUT", "/api/rsvp", args);

/** The token is the last path segment of /invite/<token>. */
export function tokenFromLocation(loc: Location = location): string | null {
  const m = loc.pathname.match(/^\/invite\/([A-Za-z0-9_-]{22})\/?$/);
  return m ? m[1] : null;
}
