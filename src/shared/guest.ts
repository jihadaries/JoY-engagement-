import { cleanText, textLength } from "./rsvp";
import type { GuestFields, HostSide, Lang, PublicEventConfig } from "./types";

export type GuestFieldError = "name_required" | "too_long" | "bad_language" | "bad_side" | "bad_phone";

/** Digits only, international format. Egyptian local mobiles (01xxxxxxxxx) get the 20 country code. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "").replace(/^00/, "");
  if (!digits) return null;
  if (/^01\d{9}$/.test(digits)) return "20" + digits.slice(1);
  return digits;
}

const SIDES: Record<string, HostSide> = {
  jihad: "jihad",
  "جهاد": "jihad",
  bride: "jihad",
  yasser: "yasser",
  "ياسر": "yasser",
  groom: "yasser",
  both: "both",
  "": "both",
  "الاثنين": "both",
};
const LANGS: Record<string, Lang> = { ar: "ar", arabic: "ar", "عربي": "ar", "": "ar", en: "en", english: "en", "انجليزي": "en" };

export function validateGuestFields(raw: Record<string, unknown>): { ok: true; value: GuestFields } | { ok: false; errors: Record<string, GuestFieldError> } {
  const errors: Record<string, GuestFieldError> = {};
  const displayName = cleanText(raw.displayName);
  if (!displayName) errors.displayName = "name_required";
  else if (textLength(displayName) > 80) errors.displayName = "too_long";

  const language = LANGS[cleanText(raw.language).toLowerCase()];
  if (!language) errors.language = "bad_language";
  const hostSide = SIDES[cleanText(raw.hostSide).toLowerCase()];
  if (!hostSide) errors.hostSide = "bad_side";

  const household = cleanText(raw.household) || null;
  if (household && textLength(household) > 80) errors.household = "too_long";
  const notes = cleanText(raw.notes) || null;
  if (notes && textLength(notes) > 300) errors.notes = "too_long";

  const phoneText = cleanText(raw.phone);
  const phone = phoneText ? normalizePhone(phoneText) : null;
  if (phoneText && (!phone || phone.length < 8 || phone.length > 15)) errors.phone = "bad_phone";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { displayName, language: language!, hostSide: hostSide!, household, phone, notes } };
}

export function validateEventConfig(raw: Record<string, unknown>): { ok: true; value: PublicEventConfig } | { ok: false; error: string } {
  const startTime = cleanText(raw.startTime);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return { ok: false, error: "startTime" };
  const deadline = cleanText(raw.rsvpDeadline);
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return { ok: false, error: "rsvpDeadline" };
  const mapUrl = cleanText(raw.mapUrl);
  if (mapUrl) {
    try {
      if (new URL(mapUrl).protocol !== "https:") return { ok: false, error: "mapUrl" };
    } catch {
      return { ok: false, error: "mapUrl" };
    }
  }
  const venueAr = cleanText(raw.venueAr) || null;
  const venueEn = cleanText(raw.venueEn) || null;
  if ((venueAr && textLength(venueAr) > 200) || (venueEn && textLength(venueEn) > 200)) return { ok: false, error: "venue" };
  return {
    ok: true,
    value: {
      startTime,
      timeIsFinal: raw.timeIsFinal === true,
      venueAr,
      venueEn,
      venueIsFinal: raw.venueIsFinal === true,
      mapUrl: mapUrl || null,
      rsvpDeadline: deadline || null,
    },
  };
}
