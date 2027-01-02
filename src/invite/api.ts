import type { AttendeeInput, RsvpRecord } from "../shared/rsvp";
import type { HouseholdMember, InviteResponse } from "../shared/types";

// The guest page talks to the Google Sheet's script (deployed as a web app, see guides/SETUP.md).
// Its address is set at build time from live.config.json (or SHEET_API in tests).
declare const __SHEET_API__: string;

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: "not_found" | "conflict" | "invalid" | "rate_limited" | "network"; data?: any };

const TIMEOUT_MS = 30_000; // the script can take a few seconds to wake up

let lastCall = 0;

/**
 * Wake the Sheet's script while the guest is still choosing, so "Confirm" doesn't also wait for
 * Google to start it. A plain GET, answered without opening the sheet; at most every few minutes.
 */
export function warmUp(): void {
  if (Date.now() - lastCall < 4 * 60_000) return;
  lastCall = Date.now();
  fetch(__SHEET_API__, { mode: "no-cors", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" }).catch(() => undefined);
}

async function call<T>(body: Record<string, unknown>): Promise<ApiResult<T>> {
  lastCall = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    // text/plain keeps this a "simple" cross-site request, which Apps Script answers without a preflight.
    res = await fetch(__SHEET_API__, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
  } catch {
    return { ok: false, kind: "network" };
  } finally {
    clearTimeout(timer);
  }
  let out: any = null;
  try {
    out = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok || !out || typeof out !== "object") return { ok: false, kind: "network" };
  if (out.ok === true) return { ok: true, data: out.data as T };
  if (out.error === "not_found" || out.error === "conflict" || out.error === "invalid" || out.error === "rate_limited") return { ok: false, kind: out.error, data: out.data };
  return { ok: false, kind: "network" };
}

export const loadInvite = (token: string) => call<InviteResponse>({ action: "invite", token });

export const submitRsvp = (args: { token: string; requestId: string; expectedVersion: number; attendance: "yes" | "no"; attendees: AttendeeInput[] }) =>
  call<{ rsvp: RsvpRecord; household?: HouseholdMember[] }>({ action: "rsvp", ...args });

/**
 * The link code is the part after # in the link (…/JoY-engagement-invitation/#<code>). Browsers never send that part to the
 * web server, so it stays out of GitHub's logs; the page sends it only to the Google Sheet.
 */
export function tokenFromLocation(loc: Location = location): string | null {
  const m = loc.hash.match(/^#([A-Za-z0-9_-]{22})$/);
  return m ? m[1] : null;
}
