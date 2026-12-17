import { describe, expect, it } from "vitest";
import { LIMITS, cleanText, headcount, validateRsvp } from "../../src/shared/rsvp";

const me = (over: Partial<{ attending: boolean; wordForYasser: string; wordForJihad: string }> = {}) => ({
  name: "ignored",
  attending: true,
  wordForYasser: "",
  wordForJihad: "",
  ...over,
});
const person = (name: string, wordForYasser = "", wordForJihad = "") => ({ name, attending: true, wordForYasser, wordForJihad });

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
    const r = validateRsvp({ attendance: "no", attendees: [me({ wordForYasser: "x" }), person("Old")] }, "نور");
    expect(r.ok).toBe(true);
    expect(r.value).toEqual({ attendance: "no", attendees: [] });
  });

  it("takes the main guest's name from the invitation, never from the request", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [{ ...me(), name: "Someone else" }] }, "نور");
    expect(r.value?.attendees[0]).toMatchObject({ name: "نور", isPrimary: true, attending: true });
  });

  it("keeps words optional and trims them", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [me({ wordForYasser: "  هادئ ", wordForJihad: "" })] }, "نور");
    expect(r.value?.attendees[0]).toMatchObject({ wordForYasser: "هادئ", wordForJihad: null });
  });

  it("lets a guest answer for others without attending themselves", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [me({ attending: false, wordForYasser: "dropped" }), person("ليلى", "كريم")] }, "عمر");
    expect(r.ok).toBe(true);
    expect(r.value?.attendees).toEqual([
      { name: "عمر", isPrimary: true, attending: false, wordForYasser: null, wordForJihad: null },
      { name: "ليلى", isPrimary: false, attending: true, wordForYasser: "كريم", wordForJihad: null },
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

  it("limits name and word length in characters, not UTF-16 units", () => {
    const okWord = "🌿".repeat(LIMITS.wordMax);
    expect(validateRsvp({ attendance: "yes", attendees: [me({ wordForJihad: okWord })] }, "x").ok).toBe(true);
    const r = validateRsvp({ attendance: "yes", attendees: [me({ wordForJihad: okWord + "a" }), person("n".repeat(LIMITS.nameMax + 1))] }, "x");
    expect(r.fieldErrors).toEqual({ "0.wordForJihad": "word_too_long", "1.name": "name_too_long" });
  });

  it("silently caps the number of people", () => {
    const many = [me(), ...Array.from({ length: LIMITS.peopleMax }, (_, i) => person(`P${i}`))];
    expect(validateRsvp({ attendance: "yes", attendees: many }, "x").formError).toBe("too_many_people");
  });

  it("keeps formula-like words as typed (escaping happens at export)", () => {
    const r = validateRsvp({ attendance: "yes", attendees: [me({ wordForYasser: "=SUM(A1)" })] }, "x");
    expect(r.value?.attendees[0].wordForYasser).toBe("=SUM(A1)");
  });
});

describe("headcount", () => {
  it("counts only attending people on a yes", () => {
    expect(headcount(null)).toBe(0);
    expect(headcount({ attendance: "no", attendees: [] })).toBe(0);
    expect(headcount({ attendance: "yes", attendees: [{ attending: true }, { attending: false }, { attending: true }] })).toBe(2);
  });
});
