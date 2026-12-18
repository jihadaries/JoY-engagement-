import { describe, expect, it } from "vitest";
import { buildIcs, cairoToUtc } from "../../src/invite/calendar";
import type { PublicEventConfig } from "../../src/shared/types";

const base: PublicEventConfig = {
  startTime: "15:00",
  timeIsFinal: false,
  venueAr: "قاعة تجريبية",
  venueEn: "Sample Hall",
  venueIsFinal: false,
  mapUrl: "https://maps.example.com/x",
  rsvpDeadline: "2027-01-15",
};
const unfold = (ics: string) => ics.replace(/\r\n /g, "");

describe("cairoToUtc", () => {
  it("uses Cairo winter time (UTC+2) whatever the device's zone", () => {
    expect(cairoToUtc("2027-01-22", "15:00").toISOString()).toBe("2027-01-22T13:00:00.000Z");
    expect(cairoToUtc("2027-01-22", "00:30").toISOString()).toBe("2027-01-21T22:30:00.000Z");
  });
});

describe("buildIcs", () => {
  it("builds a valid event with a stable UID and a 3-hour slot", () => {
    const ics = buildIcs("en", base, "https://example.org/invite/abc", new Date("2026-12-20T10:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    const text = unfold(ics);
    expect(text).toContain("UID:jy-engagement-20270122@jihad-yasser");
    expect(text).toContain("DTSTART:20270122T130000Z");
    expect(text).toContain("DTEND:20270122T160000Z");
    expect(text).toContain("SUMMARY:Jihad & Yasser's engagement");
    expect(text).toContain("The time is provisional and may change.");
    expect(text).toContain("URL:https://example.org/invite/abc");
  });

  it("only includes the venue and map once the venue is final", () => {
    expect(unfold(buildIcs("ar", base, "https://x.test/"))).not.toContain("LOCATION");
    const final = unfold(buildIcs("ar", { ...base, venueIsFinal: true, timeIsFinal: true }, "https://x.test/"));
    expect(final).toContain("LOCATION:قاعة تجريبية");
    expect(final).toContain("https://maps.example.com/x");
    expect(final).not.toContain("مبدئي");
  });

  it("escapes special characters and folds long lines at 75 bytes", () => {
    const ics = buildIcs("en", { ...base, venueIsFinal: true, venueEn: "Hall, Floor 2; Room A" }, "https://x.test/" + "a".repeat(120));
    expect(unfold(ics)).toContain("LOCATION:Hall\\, Floor 2\\; Room A");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
