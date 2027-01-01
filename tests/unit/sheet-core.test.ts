import { describe, expect, it } from "vitest";
import {
  GUEST_COLUMNS,
  GUEST_KEYS,
  applySubmission,
  autoValues,
  duplicateChecks,
  findColumns,
  nextGuestIds,
  parseDate,
  parseGuests,
  parseSettings,
  parseReply,
  parseTime,
  personId,
  publicConfig,
  safeText,
  tokenFromHex,
  type Guest,
} from "../../src/sheet/core";

const headers = GUEST_KEYS.map((k) => GUEST_COLUMNS[k].header);
const cols = (() => {
  const f = findColumns(headers);
  if (!f.ok) throw new Error("columns");
  return f.columns;
})();
const row = (fields: Partial<Record<(typeof GUEST_KEYS)[number], unknown>>) => GUEST_KEYS.map((k) => fields[k] ?? "") as string[];
const guest = (over: Partial<Guest> = {}): Guest => ({ row: 2, id: "G001", name: "نور", language: "ar", phone: null, side: "both", household: null, token: "A".repeat(22), reply: null, sent: null, ...over });

describe("columns", () => {
  it("are found by header, in any order and case", () => {
    const shuffled = [...headers].reverse().map((h) => h.toUpperCase());
    const f = findColumns(["Extra", ...shuffled]);
    expect(f.ok && f.columns.name).toBe(headers.length);
    expect(f.ok && f.columns.reply).toBe(1);
  });
  it("report what is missing", () => {
    expect(findColumns(headers.filter((h) => h !== "Link code"))).toEqual({ ok: false, missing: ["Link code"] });
  });
});

describe("guest rows", () => {
  it("skip rows without a name and read languages, sides and phones", () => {
    const rows = [
      row({ name: " Alex ", language: "English", phone: 1001234567, side: "groom" }),
      row({ name: "", token: "B".repeat(22) }),
      row({ name: "سارة", language: "", phone: "+44 7700 900123", token: "short" }),
    ];
    const guests = parseGuests(rows, cols);
    expect(guests).toHaveLength(2);
    expect(guests[0]).toMatchObject({ row: 2, name: "Alex", language: "en", phone: "201001234567", side: "yasser", token: null });
    // A malformed code is ignored rather than looked up.
    expect(guests[1]).toMatchObject({ row: 4, language: "ar", phone: "447700900123", token: null });
  });
});

describe("settings", () => {
  it("fill in what is missing and accept friendly formats", () => {
    const s = parseSettings([
      ["Start time", "3:00 PM"],
      ["Time is final", "TRUE"],
      ["Reply by", "15/01/2027"],
      ["Venue is final", false],
    ]);
    expect(s.problems).toEqual([]);
    expect(s.address).toBe("https://jihadaries.github.io/JoY-engagement-invitation/");
    expect(s.event).toMatchObject({ startTime: "15:00", timeIsFinal: true, rsvpDeadline: "2027-01-15", venueIsFinal: false });
  });
  it("report bad values and fall back safely", () => {
    const s = parseSettings([
      ["Invitation address", "http://example.com"],
      ["Start time", "noon"],
      ["Map link", "javascript:alert(1)"],
    ]);
    expect(s.problems).toHaveLength(3);
    expect(s.event.mapUrl).toBeNull();
    expect(s.event.startTime).toBe("15:00");
  });
  it("keep the venue and map hidden until the venue is final", () => {
    const s = parseSettings([["Venue is final", false]]);
    expect(publicConfig(s.event)).toMatchObject({ venueAr: null, venueEn: null, mapUrl: null, venueIsFinal: false });
    const final = parseSettings([]);
    expect(publicConfig(final.event).venueAr).toBe("قاعة ماجيك، دار ضباط المهندسين بحلوان");
  });
  it("parse times and dates", () => {
    expect(parseTime("15:00")).toBe("15:00");
    expect(parseTime("12 am")).toBe("00:00");
    expect(parseTime("3 م")).toBe("15:00");
    expect(parseTime("25:00")).toBeNull();
    expect(parseDate("2027-1-5")).toBe("2027-01-05");
    expect(parseDate("Jan 15")).toBeNull();
  });
});

describe("stored replies", () => {
  it("from before the single word still load, without a word", () => {
    const old = JSON.stringify({ attendance: "yes", version: 2, updatedAt: "t", requestId: "r", attendees: [{ name: "نور", isPrimary: true, attending: true, wordForYasser: "x", wordForJihad: "y" }] });
    expect(parseReply(old)?.attendees).toEqual([{ name: "نور", isPrimary: true, attending: true, word: null }]);
  });
});

describe("guest IDs", () => {
  it("continue after the highest one and number the people each guest adds", () => {
    expect(nextGuestIds([guest({ id: "G007" }), guest({ id: null })], 2)).toEqual(["G008", "G009"]);
    expect(nextGuestIds([], 1)).toEqual(["G001"]);
    expect(personId(guest({ id: "G012" }), 0)).toBe("G012");
    expect(personId(guest({ id: "G012" }), 2)).toBe("G012-3");
  });
});

describe("link codes", () => {
  it("are 22 base64url characters from the random digits", () => {
    const t = tokenFromHex("f".repeat(33));
    expect(t).toBe("_".repeat(22));
    expect(tokenFromHex("0123456789abcdef0123456789abcdef0")).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(() => tokenFromHex("abc")).toThrow();
  });
});

describe("replies", () => {
  const body = (over: object = {}) => ({ requestId: "req-00000001", expectedVersion: 0, attendance: "yes", attendees: [{ attending: true, word: "جرس" }], ...over });
  it("are validated with the guest's own name and versioned", () => {
    const out = applySubmission(guest(), body(), "2026-12-27T10:00:00.000Z");
    expect(out.kind).toBe("saved");
    if (out.kind !== "saved") return;
    expect(out.reply).toMatchObject({ version: 1, requestId: "req-00000001", attendance: "yes" });
    expect(out.reply.attendees[0]).toMatchObject({ name: "نور", isPrimary: true, word: "جرس" });
  });
  it("are idempotent on retry and conflict when stale", () => {
    const first = applySubmission(guest(), body(), "t");
    if (first.kind !== "saved") throw new Error();
    const g = guest({ reply: first.reply });
    expect(applySubmission(g, body(), "t2")).toEqual({ kind: "saved", reply: first.reply, changed: false, household: [] });
    expect(applySubmission(g, body({ requestId: "req-00000002" }), "t2").kind).toBe("conflict");
    expect(applySubmission(g, body({ requestId: "req-00000002", expectedVersion: 1 }), "t3").kind).toBe("saved");
  });
  it("reject bad requests and bad answers", () => {
    expect(applySubmission(guest(), body({ requestId: "x" }), "t").kind).toBe("invalid");
    expect(applySubmission(guest(), body({ expectedVersion: -1 }), "t").kind).toBe("invalid");
    const blank = applySubmission(guest(), body({ attendees: [{ attending: true }, { name: " " }] }), "t");
    expect(blank).toEqual({ kind: "invalid", detail: { formError: undefined, fieldErrors: { "1.name": "name_required" } } });
    // The word is checked on the sheet's side too, whatever the page sent.
    const bad = applySubmission(guest(), body({ attendees: [{ attending: true, word: "Kind" }, { name: "Sam", word: "بيت" }, { name: "Lee", word: "J4" }] }), "t");
    expect(bad).toEqual({ kind: "invalid", detail: { formError: undefined, fieldErrors: { "0.word": "word_letter", "1.word": "word_letter", "2.word": "word_chars" } } });
  });
});

describe("what goes back into the sheet", () => {
  it("keeps anything a guest typed from becoming a formula", () => {
    expect(safeText("=IMPORTXML(1)")).toBe("'=IMPORTXML(1)");
    expect(safeText("+20")).toBe("'+20");
    expect(safeText("نور")).toBe("نور");
  });
  it("fills the link, WhatsApp button, status and words", () => {
    const g = guest({
      phone: "201001234567",
      reply: {
        attendance: "yes",
        version: 1,
        updatedAt: "2026-12-27T10:00:00.000Z",
        requestId: "r",
        attendees: [
          { name: "نور", isPrimary: true, attending: false, word: null },
          { name: "=cmd", isPrimary: false, attending: true, word: "=طيب" },
        ],
      },
    });
    const v = autoValues(g, "https://x.test/invite/", new Map(), (iso) => iso.slice(0, 10));
    expect(v.link).toBe(`https://x.test/invite/#${"A".repeat(22)}`);
    expect(v.whatsapp).toMatch(/^=HYPERLINK\("https:\/\/wa\.me\/201001234567\?text=[^"]+","Send"\)$/);
    expect(v.status).toBe("Attending");
    expect(v.coming).toBe(1);
    expect(v.who).toBe("'=cmd (not coming themselves)");
    // The sheet never trusts a stored word to be safe: it is still written as text.
    expect(v.words).toBe("'=cmd: =طيب");
    expect(v.repliedAt).toBe("2026-12-27");
    expect(autoValues(guest({ token: null }), "https://x.test/", new Map(), String)).toMatchObject({ link: "", whatsapp: "", status: "No link yet" });
  });
  it("flags someone added by a relative who also has their own link", () => {
    const sara = guest({ row: 3, name: "سارة", token: "S".repeat(22) });
    const omar = guest({
      row: 4,
      name: "عمر",
      token: "O".repeat(22),
      reply: { attendance: "yes", version: 1, updatedAt: "t", requestId: "r", attendees: [
        { name: "عمر", isPrimary: true, attending: true, word: null },
        { name: "ساره", isPrimary: false, attending: true, word: null },
      ] },
    });
    expect(duplicateChecks([sara, omar]).get(4)).toBe("ساره also has their own link (row 3)");
  });
});
