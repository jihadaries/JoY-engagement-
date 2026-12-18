import { describe, expect, it } from "vitest";
import { findDuplicates, normalizeName } from "../../src/shared/names";

describe("normalizeName", () => {
  it("ignores diacritics, hamza forms, ta marbuta and alef maqsura", () => {
    expect(normalizeName("عُمَر")).toBe(normalizeName("عمر"));
    expect(normalizeName("أحمد")).toBe(normalizeName("احمد"));
    expect(normalizeName("فاطمة")).toBe(normalizeName("فاطمه"));
    expect(normalizeName("منى")).toBe(normalizeName("مني"));
  });
  it("ignores case, punctuation and English titles", () => {
    expect(normalizeName("Dr. Alex  Smith")).toBe("alex smith");
  });
});

const inv = (id: string, displayName: string, added: string[] = [], status = "active") => ({
  id,
  displayName,
  status,
  rsvp: added.length
    ? { attendance: "yes", attendees: [{ name: displayName, isPrimary: true, attending: true }, ...added.map((name) => ({ name, isPrimary: false, attending: true }))] }
    : null,
});

describe("findDuplicates", () => {
  it("flags someone added by a relative who also has their own invitation", () => {
    const flags = findDuplicates([inv("1", "سارة", ["عُمر"]), inv("2", "عمر")]);
    expect(flags).toEqual([
      { addedByInvitationId: "1", addedByName: "سارة", attendeeName: "عُمر", matches: [{ invitationId: "2", name: "عمر", kind: "own_invitation" }] },
    ]);
  });
  it("flags the same person added from two invitations", () => {
    const flags = findDuplicates([inv("1", "A", ["ليلى"]), inv("2", "B", ["ليلي"])]);
    expect(flags.map((f) => f.addedByInvitationId)).toEqual(["1", "2"]);
    expect(flags[0].matches[0]).toMatchObject({ invitationId: "2", kind: "also_added_by" });
  });
  it("ignores revoked invitations and unrelated names", () => {
    expect(findDuplicates([inv("1", "سارة", ["عمر"]), inv("2", "عمر", [], "revoked"), inv("3", "نور")])).toEqual([]);
  });
});
