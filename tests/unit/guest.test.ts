import { describe, expect, it } from "vitest";
import { normalizePhone, validateEventConfig, validateGuestFields } from "../../src/shared/guest";

describe("normalizePhone", () => {
  it("adds Egypt's code to local mobiles and strips formatting", () => {
    expect(normalizePhone("010 1234 5678")).toBe("201012345678");
    expect(normalizePhone("+20 101 234 5678")).toBe("201012345678");
    expect(normalizePhone("0044 7700 900123")).toBe("447700900123");
    expect(normalizePhone("--")).toBeNull();
  });
});

describe("validateGuestFields", () => {
  it("accepts Arabic and English aliases and defaults", () => {
    const r = validateGuestFields({ displayName: " نور ", language: "عربي", hostSide: "جهاد", phone: "01012345678" });
    expect(r).toEqual({ ok: true, value: { displayName: "نور", language: "ar", hostSide: "jihad", household: null, phone: "201012345678", notes: null } });
    const r2 = validateGuestFields({ displayName: "Alex", language: "English", hostSide: "groom" });
    expect(r2.ok && r2.value).toMatchObject({ language: "en", hostSide: "yasser" });
    const r3 = validateGuestFields({ displayName: "X" });
    expect(r3.ok && r3.value).toMatchObject({ language: "ar", hostSide: "both" });
  });
  it("reports each bad field", () => {
    const r = validateGuestFields({ displayName: "", language: "fr", hostSide: "cousin", phone: "12" });
    expect(r).toEqual({ ok: false, errors: { displayName: "name_required", language: "bad_language", hostSide: "bad_side", phone: "bad_phone" } });
  });
});

describe("validateEventConfig", () => {
  const base = { startTime: "15:00", rsvpDeadline: "2027-01-15" };
  it("accepts a provisional config", () => {
    const r = validateEventConfig(base);
    expect(r).toEqual({ ok: true, value: { startTime: "15:00", timeIsFinal: false, venueAr: null, venueEn: null, venueIsFinal: false, mapUrl: null, rsvpDeadline: "2027-01-15" } });
  });
  it("rejects a bad time, date or non-https map link", () => {
    expect(validateEventConfig({ ...base, startTime: "3pm" })).toEqual({ ok: false, error: "startTime" });
    expect(validateEventConfig({ ...base, rsvpDeadline: "15/1/2027" })).toEqual({ ok: false, error: "rsvpDeadline" });
    expect(validateEventConfig({ ...base, mapUrl: "javascript:alert(1)" })).toEqual({ ok: false, error: "mapUrl" });
    expect(validateEventConfig({ ...base, mapUrl: "http://maps.example.com" })).toEqual({ ok: false, error: "mapUrl" });
  });
});
