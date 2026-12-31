// The invitation's server logic, run by Google Apps Script inside the couple's Google Sheet.
// Pure functions over sheet rows: no Apps Script APIs here, so all of it is unit-tested in Node.
// main.ts reads and writes the sheet and calls these.
import { normalizePhone, parseLanguage, parseSide } from "../shared/guest";
import { findDuplicates } from "../shared/names";
import { cleanText, headcount, validateRsvp, type RsvpRecord } from "../shared/rsvp";
import type { HostSide, InviteResponse, Lang, PublicEventConfig } from "../shared/types";
import { whatsappUrl } from "../shared/whatsapp";

export type Cell = string | number | boolean | Date | null | undefined;

// ---- The Guests tab ----

/** Guests tab columns, found by their header text, so the couple can move or add columns freely. */
export const GUEST_COLUMNS = {
  name: { header: "Name", fill: true, note: "The guest's name as it should appear on their invitation." },
  language: { header: "Language", fill: true, note: "Arabic or English. Empty means Arabic." },
  phone: { header: "Phone", fill: true, note: "Optional, for the WhatsApp button. 01xxxxxxxxx or with a country code." },
  side: { header: "Side", fill: true, note: "Jihad, Yasser or Both. Optional." },
  household: { header: "Household", fill: true, note: "Optional, for your own grouping. Guests never see it." },
  notes: { header: "Notes", fill: true, note: "Optional, private notes. Guests never see them." },
  // Optional, so a sheet set up before it existed keeps working until "Set up the sheet" adds it.
  newLink: { header: "New link", fill: true, optional: true, note: "Tick to replace this guest's link: the old one stops working at once, the reply is kept." },
  id: { header: "Guest ID", fill: false, note: "A short ID for each guest, given with their first link and never changed." },
  link: { header: "Link", fill: false, note: "The guest's personal invitation. Filled by Invitation > Create links." },
  whatsapp: { header: "WhatsApp", fill: false, note: "Opens WhatsApp with the invitation message ready to send." },
  status: { header: "Status", fill: false, note: "No link yet, Waiting, Attending or Declined." },
  coming: { header: "People coming", fill: false, note: "How many people this reply brings, the guest included if they come." },
  who: { header: "Who's coming", fill: false, note: "Everyone this guest said is coming." },
  words: { header: "Words", fill: false, note: "Each person's surprise word (starting with ج or ي)." },
  repliedAt: { header: "Replied at", fill: false, note: "Cairo time of the latest reply or change." },
  check: { header: "Check", fill: false, note: "Someone who may be counted twice, for example added by a relative and also invited." },
  token: { header: "Link code", fill: false, note: "The secret part of the link. Clear it, or use Invitation > New link, to stop a link working." },
  reply: { header: "Reply data", fill: false, note: "The full reply, kept by the invitation. Please don't edit." },
} as const;

export type GuestKey = keyof typeof GUEST_COLUMNS;
export const GUEST_KEYS = Object.keys(GUEST_COLUMNS) as GuestKey[];
/** Columns written by the script, never by hand. */
export const AUTO_KEYS = ["id", "link", "whatsapp", "status", "coming", "who", "words", "repliedAt", "check", "token", "reply"] as const satisfies readonly GuestKey[];
type Kept = "id" | "token" | "reply";
/** The automatic columns rewritten on every refresh (the ID, link code and reply are written on their own). */
export const DERIVED_KEYS = AUTO_KEYS.filter((k): k is Exclude<(typeof AUTO_KEYS)[number], Kept> => k !== "id" && k !== "token" && k !== "reply");
export type Columns = Record<GuestKey, number>;

/** Map each column to its position (0-based) from the header row. Returns the missing required headers, if any. */
export function findColumns(headers: Cell[]): { ok: true; columns: Columns } | { ok: false; missing: string[] } {
  const norm = headers.map((h) => cleanText(String(h ?? "")).toLowerCase());
  const columns = {} as Columns;
  const missing: string[] = [];
  for (const key of GUEST_KEYS) {
    const c: { header: string; optional?: boolean } = GUEST_COLUMNS[key];
    const i = norm.indexOf(c.header.toLowerCase());
    // A missing optional column is -1.
    if (i < 0 && !c.optional) missing.push(c.header);
    else columns[key] = i;
  }
  return missing.length ? { ok: false, missing } : { ok: true, columns };
}

/** The stored reply: what the guest page sees, plus the id of the request that saved it (for safe retries). */
export interface StoredReply extends RsvpRecord {
  requestId: string;
}

export interface Guest {
  /** 1-based sheet row. */
  row: number;
  /** "G001": given with the first link, never changed or reused. */
  id: string | null;
  name: string;
  language: Lang;
  phone: string | null;
  side: HostSide;
  household: string | null;
  token: string | null;
  reply: StoredReply | null;
}

const text = (v: Cell): string => (v instanceof Date ? "" : cleanText(v === null || v === undefined ? "" : String(v)));

export function parseReply(v: Cell): StoredReply | null {
  const raw = typeof v === "string" ? v.trim() : "";
  if (!raw.startsWith("{")) return null;
  try {
    const r = JSON.parse(raw) as StoredReply;
    if ((r.attendance !== "yes" && r.attendance !== "no") || !Array.isArray(r.attendees) || typeof r.version !== "number") return null;
    // Replies saved before the single surprise word (two words per person) keep their people, without a word.
    r.attendees = r.attendees.map((a) => ({ name: a.name, isPrimary: a.isPrimary, attending: a.attending, word: typeof a.word === "string" ? a.word : null }));
    return r;
  } catch {
    return null;
  }
}

/** Every row with a name. Rows without a name are ignored, even if they still hold a link code. */
export function parseGuests(rows: Cell[][], cols: Columns, firstRow = 2): Guest[] {
  const out: Guest[] = [];
  rows.forEach((r, i) => {
    const name = text(r[cols.name]);
    if (!name) return;
    const token = text(r[cols.token]);
    const id = text(r[cols.id]);
    out.push({
      row: firstRow + i,
      id: GUEST_ID.test(id) ? id : null,
      name,
      language: parseLanguage(r[cols.language]),
      phone: normalizePhone(r[cols.phone] as string | number),
      side: parseSide(r[cols.side]),
      household: text(r[cols.household]) || null,
      token: isWellFormedToken(token) ? token : null,
      reply: parseReply(r[cols.reply]),
    });
  });
  return out;
}

const GUEST_ID = /^G\d{3,}$/;

/** The next unused guest IDs, after the highest one in the sheet: G001, G002… */
export function nextGuestIds(guests: Guest[], count: number): string[] {
  const top = Math.max(0, ...guests.map((g) => (g.id ? Number(g.id.slice(1)) : 0)));
  return Array.from({ length: count }, (_, i) => `G${String(top + i + 1).padStart(3, "0")}`);
}

/** Each person's ID: the invitation's, then -2, -3… for the people the guest added. */
export const personId = (guest: Guest, index: number) => (guest.id ? (index === 0 ? guest.id : `${guest.id}-${index + 1}`) : "");

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * A link code from random hex digits (at least 33): 22 base64url characters, 132 random bits.
 * Apps Script's only secure random source is Utilities.getUuid(), so main.ts feeds it UUIDs.
 */
export function tokenFromHex(hex: string): string {
  const bits = [...hex.replace(/[^0-9a-f]/gi, "")].map((h) => parseInt(h, 16).toString(2).padStart(4, "0")).join("");
  if (bits.length < 132) throw new Error("not enough random digits");
  let out = "";
  for (let i = 0; i < 132; i += 6) out += B64URL[parseInt(bits.slice(i, i + 6), 2)];
  return out;
}

/** Link codes are exactly 22 base64url characters (132 random bits). Anything else is never looked up. */
export function isWellFormedToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{22}$/.test(token);
}

export function findByToken(guests: Guest[], token: string): Guest | null {
  if (!isWellFormedToken(token)) return null;
  return guests.find((g) => g.token === token) ?? null;
}

// ---- The Settings tab ----

export const SETTINGS = {
  address: { label: "Invitation address", initial: "https://jihadaries.github.io/JoY-engagement-invitation/" },
  startTime: { label: "Start time", initial: "15:00" },
  timeIsFinal: { label: "Time is final", initial: true },
  venueAr: { label: "Venue (Arabic)", initial: "قاعة ماجيك، دار ضباط المهندسين بحلوان" },
  venueEn: { label: "Venue (English)", initial: "Magic Hall, Engineers Officers' Club, Helwan" },
  venueIsFinal: { label: "Venue is final", initial: true },
  mapUrl: { label: "Map link", initial: "https://maps.app.goo.gl/VGUUFJAd8WaHbZ1i6" },
  rsvpDeadline: { label: "Reply by", initial: "2027-01-15" },
} as const;
export type SettingKey = keyof typeof SETTINGS;

export interface Settings {
  address: string;
  event: PublicEventConfig;
  problems: string[];
}

const bool = (v: Cell) => v === true || /^(true|yes|نعم|✓)$/i.test(text(v));

/** "15:00", "3:00 PM", "3 pm" → "15:00". */
export function parseTime(v: Cell): string | null {
  const m = text(v).toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|ص|م)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? "0");
  const half = m[3];
  if (half) {
    if (h < 1 || h > 12) return null;
    if (half === "pm" || half === "م") h = (h % 12) + 12;
    else h = h % 12;
  }
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** "2027-01-15" or "15/01/2027" → "2027-01-15". */
export function parseDate(v: Cell): string | null {
  const t = text(v);
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

/**
 * Read the Settings tab (label in the first column, value in the second). Dates and times
 * must arrive as text: main.ts formats any date cells first. Problems are reported, not thrown.
 */
export function parseSettings(rows: Cell[][]): Settings {
  const byLabel = new Map(rows.map((r) => [text(r[0]).toLowerCase(), r[1]] as const));
  const get = (k: SettingKey): Cell => (byLabel.has(SETTINGS[k].label.toLowerCase()) ? byLabel.get(SETTINGS[k].label.toLowerCase()) : SETTINGS[k].initial);
  const problems: string[] = [];

  let address = text(get("address"));
  if (!/^https:\/\/[^\s#?]+$/.test(address)) {
    problems.push(`"${SETTINGS.address.label}" must be an https address.`);
    address = SETTINGS.address.initial;
  }
  if (!address.endsWith("/")) address += "/";

  let startTime = parseTime(get("startTime"));
  if (!startTime) {
    problems.push(`"${SETTINGS.startTime.label}" should look like 15:00 or 3:00 PM.`);
    startTime = SETTINGS.startTime.initial;
  }
  const deadlineText = text(get("rsvpDeadline"));
  const rsvpDeadline = deadlineText ? parseDate(deadlineText) : null;
  if (deadlineText && !rsvpDeadline) problems.push(`"${SETTINGS.rsvpDeadline.label}" should look like 2027-01-15.`);
  let mapUrl: string | null = text(get("mapUrl")) || null;
  if (mapUrl && !/^https:\/\/[^\s"<>]+$/.test(mapUrl)) {
    problems.push(`"${SETTINGS.mapUrl.label}" must be an https link.`);
    mapUrl = null;
  }
  return {
    address,
    problems,
    event: {
      startTime,
      timeIsFinal: bool(get("timeIsFinal")),
      venueAr: text(get("venueAr")).slice(0, 200) || null,
      venueEn: text(get("venueEn")).slice(0, 200) || null,
      venueIsFinal: bool(get("venueIsFinal")),
      mapUrl,
      rsvpDeadline,
    },
  };
}

/** What a guest may see: venue text and the map link stay hidden until the venue is marked final. */
export function publicConfig(c: PublicEventConfig): PublicEventConfig {
  const venueFinal = c.venueIsFinal && !!(c.venueAr || c.venueEn);
  return {
    startTime: c.startTime,
    timeIsFinal: c.timeIsFinal,
    venueAr: venueFinal ? c.venueAr : null,
    venueEn: venueFinal ? c.venueEn : null,
    venueIsFinal: venueFinal,
    mapUrl: venueFinal ? c.mapUrl : null,
    rsvpDeadline: c.rsvpDeadline,
  };
}

// ---- Requests from the guest page ----

export type ApiResponse = { ok: true; data: unknown } | { ok: false; error: "not_found" | "conflict" | "invalid" | "rate_limited" | "server"; data?: unknown };

const publicReply = (r: StoredReply | null): RsvpRecord | null =>
  r && { attendance: r.attendance, version: r.version, updatedAt: r.updatedAt, attendees: r.attendees };

/** The guest's own invitation and reply, and the public event details. Nothing about anyone else. */
export function inviteResponse(guest: Guest, settings: Settings): InviteResponse {
  return {
    invitation: { displayName: guest.name, language: guest.language },
    rsvp: publicReply(guest.reply),
    event: publicConfig(settings.event),
  };
}

export type SubmitOutcome =
  | { kind: "saved"; reply: StoredReply; changed: boolean }
  | { kind: "conflict"; reply: StoredReply | null }
  | { kind: "invalid"; detail?: unknown };

/**
 * Apply a reply from the guest page to the guest's current one.
 * A retry of a request that already succeeded (same requestId) is returned as saved, unchanged;
 * a reply based on an older version (another device saved first) is a conflict.
 */
export function applySubmission(guest: Guest, body: Record<string, unknown>, nowIso: string): SubmitOutcome {
  const { requestId, expectedVersion } = body;
  if (typeof requestId !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(requestId)) return { kind: "invalid" };
  if (typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion) || expectedVersion < 0) return { kind: "invalid" };

  const current = guest.reply;
  if (current && current.requestId === requestId) return { kind: "saved", reply: current, changed: false };
  if ((current?.version ?? 0) !== expectedVersion) return { kind: "conflict", reply: current };

  const result = validateRsvp({ attendance: body.attendance, attendees: body.attendees }, guest.name);
  if (!result.ok || !result.value) return { kind: "invalid", detail: { formError: result.formError, fieldErrors: result.fieldErrors } };
  return {
    kind: "saved",
    changed: true,
    reply: { ...result.value, version: (current?.version ?? 0) + 1, updatedAt: nowIso, requestId },
  };
}

export function toResponse(outcome: SubmitOutcome): ApiResponse {
  if (outcome.kind === "saved") return { ok: true, data: { rsvp: publicReply(outcome.reply) } };
  if (outcome.kind === "conflict") return { ok: false, error: "conflict", data: { rsvp: publicReply(outcome.reply) } };
  return { ok: false, error: "invalid", data: outcome.detail ? { detail: outcome.detail } : undefined };
}

// ---- What the script writes back to the sheet ----

/**
 * Sheets treats text starting with = + - @ as a formula. Anything a guest typed is written with a
 * leading apostrophe, which Sheets hides and which keeps it plain text.
 */
export function safeText(s: string): string {
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

export const linkFor = (address: string, token: string) => `${address}#${token}`;

const SIDE_LABEL: Record<HostSide, string> = { jihad: "Jihad", yasser: "Yasser", both: "Both" };

export type AutoValues = Record<(typeof DERIVED_KEYS)[number], string | number>;

/** The automatic columns of one guest row. `format` turns an ISO time into Cairo time text. */
export function autoValues(guest: Guest, address: string, checks: Map<number, string>, format: (iso: string) => string): AutoValues {
  const link = guest.token ? linkFor(address, guest.token) : "";
  const r = guest.reply;
  const coming = r?.attendance === "yes" ? r.attendees.filter((a) => a.attending) : [];
  const words = safeText(coming.filter((a) => a.word).map((a) => `${a.name}: ${a.word}`).join(" · "));
  return {
    link,
    whatsapp: link ? `=HYPERLINK("${whatsappUrl({ displayName: guest.name, language: guest.language, link, phone: guest.phone })}","Send")` : "",
    status: !guest.token ? "No link yet" : !r ? "Waiting" : r.attendance === "yes" ? "Attending" : "Declined",
    coming: r ? headcount(r) : "",
    who: safeText(
      coming.map((a) => a.name).join(", ") + (r?.attendance === "yes" && !r.attendees[0]?.attending ? (coming.length ? " " : "") + "(not coming themselves)" : ""),
    ),
    words,
    repliedAt: r ? format(r.updatedAt) : "",
    check: checks.get(guest.row) ?? "",
  };
}

/** People who may be counted twice, as a note per guest row. Only flags; never changes a reply. */
export function duplicateChecks(guests: Guest[]): Map<number, string> {
  const byId = new Map(guests.map((g) => [String(g.row), g]));
  const flags = findDuplicates(
    guests.map((g) => ({ id: String(g.row), displayName: g.name, status: g.token ? "active" : "inactive", rsvp: g.reply })),
  );
  const notes = new Map<number, string[]>();
  const add = (row: number, note: string) => notes.set(row, [...(notes.get(row) ?? []), note]);
  for (const f of flags) {
    const adder = byId.get(f.addedByInvitationId)!;
    for (const m of f.matches) {
      if (m.kind === "own_invitation") add(adder.row, `${f.attendeeName} also has their own link (row ${m.invitationId})`);
      else add(adder.row, `${f.attendeeName} was also added by ${m.name} (row ${m.invitationId})`);
    }
  }
  return new Map([...notes].map(([row, list]) => [row, safeText([...new Set(list)].join("; "))]));
}

export const ATTENDING_HEADERS = ["Guest ID", "Person", "Invited guest", "Main guest?", "Household", "Side", "Word", "Replied at"];

/** One row per person coming: the guest list for the day, the meal count and the surprise words. */
export function attendingRows(guests: Guest[], format: (iso: string) => string): string[][] {
  const rows: string[][] = [];
  for (const g of guests) {
    if (!g.token || g.reply?.attendance !== "yes") continue;
    g.reply.attendees.forEach((a, i) => {
      if (!a.attending) return;
      rows.push([personId(g, i), safeText(a.name), safeText(g.name), a.isPrimary ? "Yes" : "No", safeText(g.household ?? ""), SIDE_LABEL[g.side], safeText(a.word ?? ""), format(g.reply!.updatedAt)]);
    });
  }
  return rows;
}

export const WORDS_HEADERS = ["Guest ID", "Guest name", "Household", "Submitted word", "RSVP status", "Submitted at"];

/** The surprise words, one row per person who gave one: the tab to download as CSV. */
export function wordRows(guests: Guest[], format: (iso: string) => string): string[][] {
  const rows: string[][] = [];
  for (const g of guests) {
    const r = g.reply;
    if (!g.token || r?.attendance !== "yes") continue;
    r.attendees.forEach((a, i) => {
      if (a.attending && a.word) rows.push([personId(g, i), safeText(a.name), safeText(g.household ?? ""), safeText(a.word), "Attending", format(r.updatedAt)]);
    });
  }
  return rows;
}

export function summaryRows(guests: Guest[], updated: string): (string | number)[][] {
  const linked = guests.filter((g) => g.token);
  const yes = linked.filter((g) => g.reply?.attendance === "yes");
  const no = linked.filter((g) => g.reply?.attendance === "no");
  return [
    ["Guests with a link", linked.length],
    ["Replied", yes.length + no.length],
    ["Attending (replies)", yes.length],
    ["People coming", yes.reduce((n, g) => n + headcount(g.reply), 0)],
    ["Declined", no.length],
    ["Waiting for a reply", linked.length - yes.length - no.length],
    ["Updated", updated],
  ];
}

/** One line for the Log tab. Names and words stay in the sheet; this only says what changed. */
export function logRow(guest: Guest, reply: StoredReply, when: string, firstReply: boolean): string[] {
  const what = reply.attendance === "yes" ? `Attending, ${headcount(reply)} ${headcount(reply) === 1 ? "person" : "people"}` : "Declined";
  return [when, safeText(guest.name), firstReply ? "Replied" : "Changed reply", what];
}
