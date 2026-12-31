// RSVP types and validation shared by the guest page and the Google Sheet's script.
// Pure TypeScript: no DOM or Apps Script APIs, so it runs everywhere and is unit-tested.

export const LIMITS = {
  nameMax: 80,
  /** The surprise word, in characters (diacritics included). */
  wordMax: 20,
  // Silent anti-abuse ceiling. Never shown to guests as a quota.
  peopleMax: 20,
} as const;

export type Attendance = "yes" | "no";

export interface AttendeeInput {
  name: string;
  attending: boolean;
  /** One word for the surprise: Arabic starting with ج or ي, or English starting with J or Y. Optional. */
  word: string;
  /** A member of the guest's household picked from their list: their Guest ID. Their name comes from the sheet. */
  guestId?: string | null;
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
  word: string | null;
  /** Set when this person is a member of the guest's household with their own invitation. */
  guestId?: string;
}

export interface RsvpRecord {
  attendance: Attendance;
  version: number;
  updatedAt: string;
  attendees: Attendee[];
}

export type WordError = "word_letter" | "word_multiple" | "word_chars" | "word_too_long";
export type FieldError = "name_required" | "name_too_long" | WordError;
export type FormError = "attendance_required" | "nobody_attending" | "too_many_people" | "invalid";

export interface ValidationResult {
  ok: boolean;
  formError?: FormError;
  /** Keyed by `${index}.name` and `${index}.word`. */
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
 * `members` maps the Guest IDs of the guest's household to their names: a person sent with a
 * `guestId` must be one of them, at most once, and gets that name. Any other ID is invalid.
 */
export function validateRsvp(raw: unknown, primaryName: string, members: ReadonlyMap<string, string> = new Map()): ValidationResult {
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
    word: primaryAttending ? optionalWord(first.word, "0.word", fieldErrors) : null,
  });

  const linked = new Set<string>();
  let badLink = false;
  list.slice(1).forEach((item, i) => {
    const index = i + 1;
    const p = (item ?? {}) as Partial<AttendeeInput>;
    if (p.guestId !== undefined && p.guestId !== null) {
      const id = typeof p.guestId === "string" ? p.guestId : "";
      const memberName = members.get(id);
      if (!memberName || linked.has(id)) {
        badLink = true;
        return;
      }
      linked.add(id);
      attendees.push({ name: memberName, isPrimary: false, attending: true, word: optionalWord(p.word, `${index}.word`, fieldErrors), guestId: id });
      return;
    }
    const name = cleanText(p.name);
    if (!name) fieldErrors[`${index}.name`] = "name_required";
    else if (textLength(name) > LIMITS.nameMax) fieldErrors[`${index}.name`] = "name_too_long";
    // Someone added by the guest is, by definition, joining. To exclude them, remove them.
    attendees.push({
      name,
      isPrimary: false,
      attending: true,
      word: optionalWord(p.word, `${index}.word`, fieldErrors),
    });
  });

  if (badLink) return { ok: false, formError: "invalid", fieldErrors };
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  if (!attendees.some((a) => a.attending)) return { ok: false, formError: "nobody_attending", fieldErrors };
  return { ok: true, fieldErrors, value: { attendance: "yes", attendees } };
}

function optionalWord(value: unknown, key: string, errors: Record<string, FieldError>): string | null {
  const checked = checkWord(value);
  if (!checked.ok) errors[key] = checked.error;
  return checked.ok ? checked.word : null;
}

// Arabic letters (hamza forms, ة and ى included) and the harakat, shadda, sukun, madda, hamza marks and dagger alef.
const ARABIC_LETTER = "\u0621-\u063A\u0641-\u064A";
const ARABIC_MARK = "\u064B-\u0655\u0670";
const ARABIC_WORD = new RegExp(`^[${ARABIC_LETTER}][${ARABIC_LETTER}${ARABIC_MARK}]*$`);
const ENGLISH_WORD = /^[A-Za-z]+$/;
// Persian-keyboard look-alikes some phones type for ي and ك.
const LOOKALIKES: Record<string, string> = { "\u06CC": "\u064A", "\u06A9": "\u0643" };

/**
 * The surprise word: exactly one word, at most 20 characters, either
 * - Arabic letters (diacritics allowed) starting with ج or ي, or
 * - English letters starting with J or Y (either case).
 * J and Y are Jihad's and Yasser's initials, as ج and ي are in Arabic. Either kind is accepted
 * whatever the page's language, so switching language never makes a word invalid.
 * Empty is allowed (the word is optional): `{ ok: true, word: null }`.
 */
export function checkWord(input: unknown): { ok: true; word: string | null } | { ok: false; error: WordError } {
  const word = cleanText(input).replace(/[\u06CC\u06A9]/g, (c) => LOOKALIKES[c]);
  if (!word) return { ok: true, word: null };
  if (/\s/.test(word)) return { ok: false, error: "word_multiple" };
  if (ARABIC_WORD.test(word)) {
    if (word[0] !== "ج" && word[0] !== "ي") return { ok: false, error: "word_letter" };
  } else if (ENGLISH_WORD.test(word)) {
    if (!/^[jy]/i.test(word)) return { ok: false, error: "word_letter" };
  } else {
    return { ok: false, error: "word_chars" };
  }
  if (textLength(word) > LIMITS.wordMax) return { ok: false, error: "word_too_long" };
  return { ok: true, word };
}

/** Number of people actually coming. Declines and non-attending representatives count as zero. */
export function headcount(rsvp: { attendance: Attendance; attendees: { attending: boolean }[] } | null | undefined): number {
  if (!rsvp || rsvp.attendance !== "yes") return 0;
  return rsvp.attendees.filter((a) => a.attending).length;
}
