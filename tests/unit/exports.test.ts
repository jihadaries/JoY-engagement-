import { unzipSync, strFromU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { attendeeRows, linkRows, summaryRows, whatsappUrl } from "../../src/admin/exports";
import { buildXlsx } from "../../src/admin/xlsx";
import type { AdminInvitation } from "../../src/shared/types";

const base = (over: Partial<AdminInvitation>): AdminInvitation => ({
  id: "i1",
  displayName: "سارة",
  language: "ar",
  hostSide: "both",
  household: "بيت سارة وعمر",
  phone: "201012345678",
  notes: null,
  status: "active",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  link: "https://example.pages.dev/invite/demoSaraHousehold00001",
  rsvp: null,
  ...over,
});
const rsvp = (attendance: "yes" | "no", attendees: { name: string; isPrimary: boolean; attending: boolean; w?: string }[]) => ({
  attendance,
  version: 1,
  updatedAt: "2026-12-02T10:00:00Z",
  submittedAt: "2026-12-02T10:00:00Z",
  source: "guest",
  updatedBy: null,
  attendees: attendees.map((a) => ({ name: a.name, isPrimary: a.isPrimary, attending: a.attending, wordForYasser: a.w ?? null, wordForJihad: null })),
});

const guests = [
  base({ rsvp: rsvp("yes", [{ name: "سارة", isPrimary: true, attending: true, w: "هادئ" }, { name: "عُمر", isPrimary: false, attending: true }]) }),
  base({ id: "i2", displayName: "عمر", rsvp: rsvp("yes", [{ name: "عمر", isPrimary: true, attending: false }, { name: "ليلى", isPrimary: false, attending: true }]) }),
  base({ id: "i3", displayName: "نور", rsvp: rsvp("no", []) }),
  base({ id: "i4", displayName: "Alex", language: "en", phone: null }),
  base({ id: "i5", displayName: "Gone", status: "revoked", rsvp: rsvp("yes", [{ name: "Gone", isPrimary: true, attending: true }]) }),
];

describe("attendeeRows", () => {
  it("lists one row per attending person on active invitations only", () => {
    const names = attendeeRows(guests).slice(1).map((r) => r[4]);
    expect(names).toEqual(["سارة", "عُمر", "ليلى"]);
  });
});

describe("summaryRows", () => {
  it("has one row per invitation with status and headcount", () => {
    const rows = summaryRows(guests, new Set(["i2"])).slice(1);
    expect(rows.map((r) => [r[1], r[6], r[7], r[10]])).toEqual([
      ["سارة", "Attending", 2, ""],
      ["عمر", "Attending", 1, "Check"],
      ["نور", "Declined", 0, ""],
      ["Alex", "Pending", 0, ""],
      ["Gone", "Revoked", 0, ""],
    ]);
  });
});

describe("WhatsApp links", () => {
  it("pre-fills the message in the guest's language and skips revoked invitations", () => {
    const url = whatsappUrl(guests[0]);
    expect(url.startsWith("https://wa.me/201012345678?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toContain(guests[0].link);
    expect(whatsappUrl(guests[3])).toMatch(/^https:\/\/wa\.me\/\?text=Dear%20Alex/);
    expect(linkRows(guests).map((r) => r[0])).toEqual(["Name", "سارة", "عمر", "نور", "Alex"]);
  });
});

describe("buildXlsx", () => {
  it("writes valid parts with Arabic text and formula-like text as plain strings", () => {
    const zip = unzipSync(buildXlsx([{ name: "Attendees", rows: [["Name", "Word"], ["سارة", "=SUM(A1)"], ["<b>&", 3]] }]));
    expect(Object.keys(zip).sort()).toEqual(
      ["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"].sort(),
    );
    const sheet = strFromU8(zip["xl/worksheets/sheet1.xml"]);
    expect(sheet).toContain("<t xml:space=\"preserve\">سارة</t>");
    expect(sheet).toContain("<t xml:space=\"preserve\">=SUM(A1)</t>");
    expect(sheet).not.toContain("<f>");
    expect(sheet).toContain("&lt;b&gt;&amp;");
    expect(sheet).toContain('<c r="B3"><v>3</v></c>');
  });
});
