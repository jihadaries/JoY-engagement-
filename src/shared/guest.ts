import { cleanText } from "./rsvp";
import type { HostSide, Lang } from "./types";

/**
 * Digits only, international format. Egyptian local mobiles (01xxxxxxxxx) get the 20 country code,
 * as do ones whose leading 0 a spreadsheet dropped (1xxxxxxxxx).
 */
export function normalizePhone(input: unknown): string | null {
  const text = typeof input === "number" ? String(Math.round(input)) : cleanText(input);
  const digits = text.replace(/[^\d]/g, "").replace(/^00/, "");
  if (!digits) return null;
  if (/^01\d{9}$/.test(digits)) return "20" + digits.slice(1);
  if (/^1[0125]\d{8}$/.test(digits)) return "20" + digits;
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
const LANGS: Record<string, Lang> = { ar: "ar", arabic: "ar", "عربي": "ar", "": "ar", en: "en", english: "en", "انجليزي": "en", "إنجليزي": "en" };

/** Arabic unless the cell says English (in either language). Unknown values count as Arabic. */
export function parseLanguage(input: unknown): Lang {
  return LANGS[cleanText(input).toLowerCase()] ?? "ar";
}

/** Whose guest this is. Unknown or empty values count as both. */
export function parseSide(input: unknown): HostSide {
  return SIDES[cleanText(input).toLowerCase()] ?? "both";
}
