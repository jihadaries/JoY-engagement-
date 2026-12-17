// RSVP types and validation shared by the guest page, the organizer view and the API.
// Pure TypeScript: no DOM or Workers APIs, so it runs everywhere and is unit-tested.

export const LIMITS = {
  nameMax: 80,
  wordMax: 40,
  // Silent anti-abuse ceiling. Never shown to guests as a quota.
  peopleMax: 20,
} as const;

export type Attendance = "yes" | "no";

export interface AttendeeInput {
  name: string;
  attending: boolean;
  wordForYasser: string;
  wordForJihad: string;
}

export interface RsvpInput {
  attendance: Attendance;
  /** attendees[0] is always the invited person (the main guest). Ignored when declining. */
  attendees: AttendeeInput[];
}

export interface Attendee {
  name: string;
  isPrimary: boolean;
  attending: boolean;
  wordForYasser: string | null;
  wordForJihad: string | null;
}

export interface RsvpRecord {
  attendance: Attendance;
  version: number;
  updatedAt: string;
  attendees: Attendee[];
}

export type FieldError = "name_required" | "name_too_long" | "word_too_long";
export type FormError = "attendance_required" | "nobody_attending" | "too_many_people" | "invalid";

export interface ValidationResult {
  ok: boolean;
  formError?: FormError;
  /** Keyed by `${index}.name`, `${index}.wordForYasser`, `${index}.wordForJihad`. */
  fieldErrors: Record<string, FieldError>;
  value?: { attendance: Attendance; attendees: Attendee[] };
}

// Control characters and bidi overrides are stripped; everything else (Arabic, emoji, Latin) is kept.
const STRIP = /[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

/** NFC-normalise, strip control characters, collapse whitespace and trim. */
export function cleanText(input: unknown): string {
  if (typeof input !== "string") return "";
  return input.normalize("NFC").replace(STRIP, " ").replace(/\s+/g, " ").trim();
}

/** Length in user-visible code points rather than UTF-16 units. */
export function textLength(s: string): number {
  return [...s].length;
}

/**
 * Validate and normalise an RSVP. `primaryName` is the invited person's display name:
 * the main guest's name always comes from the invitation, never from the request.
 */
export function validateRsvp(raw: unknown, primaryName: string): ValidationResult {
  const fieldErrors: Record<string, FieldError> = {};
  if (!raw || typeof raw !== "object") return { ok: false, formError: "invalid", fieldErrors };
  const input = raw as Partial<RsvpInput>;

  if (input.attendance !== "yes" && input.attendance !== "no") {
    return { ok: false, formError: "attendance_required", fieldErrors };
  }

  if (input.attendance === "no") {
    // Declining stores zero attendees: obsolete names and words are discarded.
    return { ok: true, fieldErrors, value: { attendance: "no", attendees: [] } };
  }

  const list = Array.isArray(input.attendees) ? input.attendees : [];
  if (list.length > LIMITS.peopleMax) return { ok: false, formError: "too_many_people", fieldErrors };

  const attendees: Attendee[] = [];
  const first = (list[0] ?? {}) as Partial<AttendeeInput>;
  const primaryAttending = first.attending !== false;
  attendees.push({
    name: primaryName,
    isPrimary: true,
    attending: primaryAttending,
    wordForYasser: primaryAttending ? optionalWord(first.wordForYasser, "0.wordForYasser", fieldErrors) : null,
    wordForJihad: primaryAttending ? optionalWord(first.wordForJihad, "0.wordForJihad", fieldErrors) : null,
  });

  list.slice(1).forEach((item, i) => {
    const index = i + 1;
    const p = (item ?? {}) as Partial<AttendeeInput>;
    const name = cleanText(p.name);
    if (!name) fieldErrors[`${index}.name`] = "name_required";
    else if (textLength(name) > LIMITS.nameMax) fieldErrors[`${index}.name`] = "name_too_long";
    // Someone added by the guest is, by definition, joining. To exclude them, remove them.
    attendees.push({
      name,
      isPrimary: false,
      attending: true,
      wordForYasser: optionalWord(p.wordForYasser, `${index}.wordForYasser`, fieldErrors),
      wordForJihad: optionalWord(p.wordForJihad, `${index}.wordForJihad`, fieldErrors),
    });
  });

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  if (!attendees.some((a) => a.attending)) return { ok: false, formError: "nobody_attending", fieldErrors };
  return { ok: true, fieldErrors, value: { attendance: "yes", attendees } };
}

function optionalWord(value: unknown, key: string, errors: Record<string, FieldError>): string | null {
  const word = cleanText(value);
  if (!word) return null;
  if (textLength(word) > LIMITS.wordMax) errors[key] = "word_too_long";
  return word;
}

/** Number of people actually coming. Declines and non-attending representatives count as zero. */
export function headcount(rsvp: { attendance: Attendance; attendees: { attending: boolean }[] } | null | undefined): number {
  if (!rsvp || rsvp.attendance !== "yes") return 0;
  return rsvp.attendees.filter((a) => a.attending).length;
}
