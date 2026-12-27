// "Add to calendar": builds a standard .ics file in the browser (works with iPhone, Android and
// desktop calendars). The event has a fixed UID, so adding it again after a time change
// updates the same entry instead of creating a second one.
import type { Lang, PublicEventConfig } from "../shared/types";
import { t } from "./i18n";

export const EVENT_DATE = "2027-01-22";
const DURATION_HOURS = 3;
const UID = "jy-engagement-20270122@jihad-yasser";

/** Convert a wall-clock time in Cairo to a UTC Date, whatever the device's own time zone. */
export function cairoToUtc(ymd: string, hhmm: string): Date {
  const [y, mo, d] = ymd.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, p.value]),
  );
  const asCairo = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  return new Date(guess - (asCairo - guess));
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** RFC 5545 lines are folded at 75 octets; continuation lines start with a space. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function buildIcs(lang: Lang, event: PublicEventConfig, inviteUrl: string, now = new Date()): string {
  const start = cairoToUtc(EVENT_DATE, event.startTime);
  const end = new Date(start.getTime() + DURATION_HOURS * 3600_000);
  const venue = event.venueIsFinal ? (lang === "ar" ? event.venueAr ?? event.venueEn : event.venueEn ?? event.venueAr) : null;
  const notes = [
    !event.timeIsFinal ? t(lang, "calendarProvisional") : "",
    venue && event.mapUrl ? event.mapUrl : "",
    t(lang, "calendarInvite", { url: inviteUrl }),
  ].filter(Boolean);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jihad and Yasser//Engagement invitation//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${UID}`,
    `DTSTAMP:${stamp(now)}`,
    `SEQUENCE:${Math.floor(now.getTime() / 1000)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(t(lang, "calendarTitle"))}`,
    venue ? `LOCATION:${escape(venue)}` : "",
    `DESCRIPTION:${escape(notes.join("\n"))}`,
    `URL:${inviteUrl}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(t(lang, "calendarTitle"))}`,
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(lang: Lang, event: PublicEventConfig) {
  // The guest's own link (its code is after the #), so the calendar entry opens their invitation.
  const ics = buildIcs(lang, event, location.href);
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "jihad-yasser-engagement.ics";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
