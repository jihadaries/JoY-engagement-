// GitHub Pages demo: stands in for ./api.ts in the `pages` build (see vite.config.ts).
// No server and no real guests. Fictional sample guests only, and replies are kept in this
// browser's localStorage. The validation is the same shared code the real API uses.
import "./demo.css";
import { validateRsvp, type AttendeeInput, type RsvpRecord } from "../shared/rsvp";
import type { InviteResponse, Lang, PublicEventConfig } from "../shared/types";
import type { ApiResult } from "./api";

export type { ApiResult };

/** The demo has no Sheet to wake. */
export function warmUp(): void {}

const GUESTS: Record<string, { displayName: string; language: Lang }> = {
  "demo-ar": { displayName: "نور", language: "ar" },
  "demo-en": { displayName: "Alex", language: "en" },
};

const EVENT: PublicEventConfig = {
  startTime: "15:00",
  timeIsFinal: true,
  // The real venue, shown in the public demo at the couple's request (18 Dec 2026).
  venueAr: "قاعة ماجيك، دار ضباط المهندسين بحلوان",
  venueEn: "Magic Hall, Engineers Officers' Club, Helwan",
  venueIsFinal: true,
  mapUrl: "https://maps.app.goo.gl/VGUUFJAd8WaHbZ1i6",
  rsvpDeadline: "2027-01-15",
};

const key = (guest: string) => `jy-demo-rsvp:${guest}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function read(guest: string): RsvpRecord | null {
  try {
    return JSON.parse(localStorage.getItem(key(guest)) ?? "null") as RsvpRecord | null;
  } catch {
    return null;
  }
}

export async function loadInvite(guest: string): Promise<ApiResult<InviteResponse>> {
  const invitation = GUESTS[guest];
  if (!invitation) return { ok: false, kind: "not_found" };
  mountDemoTools(guest);
  return { ok: true, data: { invitation, rsvp: read(guest), event: EVENT, household: [], includedBy: null } };
}

export async function submitRsvp(args: {
  token: string;
  requestId: string;
  expectedVersion: number;
  attendance: "yes" | "no";
  attendees: AttendeeInput[];
}): Promise<ApiResult<{ rsvp: RsvpRecord }>> {
  await wait(350); // let "Sending…" show, as it would online
  const invitation = GUESTS[args.token];
  if (!invitation) return { ok: false, kind: "not_found" };
  const current = read(args.token);
  if ((current?.version ?? 0) !== args.expectedVersion) return { ok: false, kind: "conflict", data: { rsvp: current } };
  const result = validateRsvp({ attendance: args.attendance, attendees: args.attendees }, invitation.displayName);
  if (!result.ok || !result.value) return { ok: false, kind: "invalid", data: { detail: { formError: result.formError, fieldErrors: result.fieldErrors } } };
  const rsvp: RsvpRecord = { ...result.value, version: (current?.version ?? 0) + 1, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(key(args.token), JSON.stringify(rsvp));
  } catch {
    return { ok: false, kind: "network" };
  }
  return { ok: true, data: { rsvp } };
}

/** The demo picks its sample guest with ?guest=demo-ar or ?guest=demo-en (Arabic by default). */
export function tokenFromLocation(loc: Location = location): string | null {
  const guest = new URLSearchParams(loc.search).get("guest") ?? "demo-ar";
  return /^[a-z-]{1,20}$/.test(guest) ? guest : null;
}

// Wording from the approved prototype's preview.
const COPY = {
  ar: {
    badge: "نسخة تجريبية خاصة",
    note: "هذه نسخة تجريبية. يُحفظ الرد على هذا الجهاز فقط، ولن يُرسل إلى أحد.",
    tools: "إعدادات التجربة",
    explain: "أمثلة على الروابط المخصصة (أسماء خيالية):",
    reset: "مسح الرد التجريبي",
    saved: "تم حفظ الرد على هذا الجهاز للتجربة فقط.",
  },
  en: {
    badge: "Private prototype",
    note: "This is a prototype. Your response is saved on this device only and will not be sent to anyone.",
    tools: "Preview controls",
    explain: "Sample personalized links (fictional names):",
    reset: "Clear sample response",
    saved: "Your response was saved on this device for demo purposes only.",
  },
} as const;

function mountDemoTools(guest: string) {
  if (document.querySelector(".demo-badge")) return;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, demo?: keyof typeof COPY.ar) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (demo) node.dataset.demo = demo;
    return node;
  };

  const badge = el("span", "demo-badge", "badge");
  document.querySelector(".topbar .brand")?.after(badge);

  const note = el("p", "demo-note", "note");
  document.querySelector("#submit")?.after(note);
  document.querySelector("#confirmationCount")?.after(el("p", "demo-note", "saved"));

  const tools = el("details", "demo-tools");
  tools.append(el("summary", "", "tools"), el("p", "", "explain"));
  const row = el("div", "demo-links");
  for (const [id, g] of Object.entries(GUESTS)) {
    const a = el("a", "");
    a.href = `?guest=${id}`;
    a.textContent = `${g.displayName} (${g.language === "ar" ? "عربي" : "English"})`;
    if (id === guest) a.setAttribute("aria-current", "page");
    // Each sample guest opens in their own language.
    a.addEventListener("click", () => sessionStorage.removeItem("jy-lang"));
    row.append(a);
  }
  const reset = el("button", "", "reset");
  reset.type = "button";
  reset.addEventListener("click", () => {
    localStorage.removeItem(key(guest));
    location.reload();
  });
  row.append(reset);
  tools.append(row);
  document.querySelector(".closing")?.append(tools);

  const translate = () => {
    const lang: Lang = document.documentElement.lang === "en" ? "en" : "ar";
    document.querySelectorAll<HTMLElement>("[data-demo]").forEach((n) => (n.textContent = COPY[lang][n.dataset.demo as keyof typeof COPY.ar]));
  };
  translate();
  new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
}
