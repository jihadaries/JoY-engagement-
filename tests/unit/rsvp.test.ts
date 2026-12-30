import { describe, expect, it } from "vitest";
import { LIMITS, checkWord, cleanText, headcount, validateRsvp } from "../../src/shared/rsvp";

const me = (over: Partial<{ attending: boolean; word: string }> = {}) => ({ name: "ignored", attending: true, word: "", ...over });
const person = (name: string, word = "") => ({ name, attending: true, word });

describe("cleanText", () => {
  it("normalises, strips control and bidi characters, collapses spaces", () => {
    expect(cleanText("  a\u202Eb\u0000c \n d ")).toBe("a b c d");
    expect(cleanText("e\u0301")).toBe("é");
    expect(cleanText(42)).toBe("");
  });
});

describe("validateRsvp", () => {
  it("requires an attendance choice", () => {
    expect(validateRsvp({ attendees: [] }, "نور").formError).toBe("attendance_required");
    expect(validateRsvp(null, "نور").formError).toBe("invalid");
  });

  it("stores zero attendees when declining, discarding any names and words", () => {
    const r = validateRsvp({ attendance: "no", attendees: [me({ word: "جرس" }), person("Old")] }, "نور");
    expect(r.ok).toBe(true);
    expect(r.value).toEqual({ attendance: "no", attendees: [] });
  });

  it("takes the main guest's name from the invitation, never from the request", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [{ ...me(), name: "Someone else" }] }, "نور");
    expect(r.value?.attendees[0]).toMatchObject({ name: "نور", isPrimary: true, attending: true });
  });

  it("keeps the word optional and trims it", () => {
    expect(validateRsvp({ attendance: "yes", attendees: [me({ word: "  ياسمين " })] }, "نور").value?.attendees[0].word).toBe("ياسمين");
    expect(validateRsvp({ attendance: "yes", attendees: [me({ word: " " })] }, "نور").value?.attendees[0].word).toBeNull();
  });

  it("lets a guest answer for others without attending themselves", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [me({ attending: false, word: "جزر" }), person("ليلى", "يمامة")] }, "عمر");
    expect(r.ok).toBe(true);
    expect(r.value?.attendees).toEqual([
      { name: "عمر", isPrimary: true, attending: false, word: null },
      { name: "ليلى", isPrimary: false, attending: true, word: "يمامة" },
    ]);
    expect(headcount({ attendance: "yes", attendees: r.value!.attendees })).toBe(1);
  });

  it("rejects a yes where nobody is attending", () => {
    expect(validateRsvp({ attendance: "yes", attendees: [me({ attending: false })] }, "عمر").formError).toBe("nobody_attending");
  });

  it("requires a name for each added person, keyed by index", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [me(), person("  ")] }, "سارة");
    expect(r.ok).toBe(false);
    expect(r.fieldErrors).toEqual({ "1.name": "name_required" });
  });

  it("checks each person's word and limits names in characters, not UTF-16 units", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [me({ word: "بيت" }), person("n".repeat(LIMITS.nameMax + 1), "جرس"), person("ليلى", "يا سمين")] }, "x");
    expect(r.fieldErrors).toEqual({ "0.word": "word_letter", "1.name": "name_too_long", "2.word": "word_multiple" });
  });

  it("silently caps the number of people", () => {
    const many = [me(), ...Array.from({ length: LIMITS.peopleMax }, (_, i) => person(`P${i}`))];
    expect(validateRsvp({ attendance: "yes", attendees: many }, "x").formError).toBe("too_many_people");
  });

  it("rejects formula-like words outright", () => {
    expect(validateRsvp({ attendance: "yes", attendees: [me({ word: "=SUM(A1)" })] }, "x").fieldErrors).toEqual({ "0.word": "word_chars" });
  });
});

describe("the surprise word", () => {
  const ok = (w: unknown) => checkWord(w);
  it("accepts one Arabic word starting with ج or ي, diacritics allowed", () => {
    for (const w of ["جزيرة", "ياسمين", "جرس", "يمامة", "جَمِيل", "يُسْر", "ج", "جَزائِر", "يآ"]) expect(ok(w), w).toEqual({ ok: true, word: w });
    expect(ok("  جرس \n")).toEqual({ ok: true, word: "جرس" });
    // A Persian keyboard's ی and ک are read as the Arabic letters.
    expect(ok("\u06CCاسمین")).toEqual({ ok: true, word: "ياسمين" });
    expect(ok("جو\u06A9")).toEqual({ ok: true, word: "جوك" });
  });
  it("also accepts one English word starting with J or Y, in either case", () => {
    for (const w of ["Journey", "jasmine", "Yellow", "yacht", "J", "YES"]) expect(ok(w), w).toEqual({ ok: true, word: w });
    expect(ok("Journey Home")).toEqual({ ok: false, error: "word_multiple" });
    expect(ok("J" + "a".repeat(LIMITS.wordMax))).toEqual({ ok: false, error: "word_too_long" });
  });
  it("is optional: empty or spaces mean no word", () => {
    expect(ok("")).toEqual({ ok: true, word: null });
    expect(ok("   ")).toEqual({ ok: true, word: null });
    expect(ok(undefined)).toEqual({ ok: true, word: null });
  });
  it("names the problem: more than one word, not Arabic, the wrong first letter, too long", () => {
    expect(ok("جرس يمامة")).toEqual({ ok: false, error: "word_multiple" });
    expect(ok("jasmine!")).toEqual({ ok: false, error: "word_chars" });
    expect(ok("Jاسمين")).toEqual({ ok: false, error: "word_chars" });
    expect(ok("jé")).toEqual({ ok: false, error: "word_chars" });
    expect(ok("book")).toEqual({ ok: false, error: "word_letter" });
    expect(ok("جرس!")).toEqual({ ok: false, error: "word_chars" });
    expect(ok("ج٣")).toEqual({ ok: false, error: "word_chars" });
    expect(ok("جـرس")).toEqual({ ok: false, error: "word_chars" });
    expect(ok("َجرس")).toEqual({ ok: false, error: "word_chars" });
    expect(ok("بيت")).toEqual({ ok: false, error: "word_letter" });
    expect(ok("الجزيرة")).toEqual({ ok: false, error: "word_letter" });
    expect(ok("ج" + "ر".repeat(LIMITS.wordMax))).toEqual({ ok: false, error: "word_too_long" });
    expect(ok("ج" + "ر".repeat(LIMITS.wordMax - 1)).ok).toBe(true);
  });
});

describe("headcount", () => {
  it("counts only attending people on a yes", () => {
    expect(headcount(null)).toBe(0);
    expect(headcount({ attendance: "no", attendees: [] })).toBe(0);
    expect(headcount({ attendance: "yes", attendees: [{ attending: true }, { attending: false }, { attending: true }] })).toBe(2);
  });
});
