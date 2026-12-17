// Loose name matching for the organizer's "possibly counted twice" flags.
// It only flags; it never merges or hides anything automatically.

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function normalizeName(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\b(the|mr|mrs|ms|dr)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface DuplicateFlag {
  /** Invitation whose guest added the person. */
  addedByInvitationId: string;
  addedByName: string;
  attendeeName: string;
  /** Other invitations whose guest has the same (normalised) name, or added the same person. */
  matches: { invitationId: string; name: string; kind: "own_invitation" | "also_added_by" }[];
}

interface InvitationLike {
  id: string;
  displayName: string;
  status: string;
  rsvp: { attendance: string; attendees: { name: string; isPrimary: boolean; attending: boolean }[] } | null;
}

/**
 * Find people who may be counted twice: someone added by a relative who also has their own
 * invitation, or the same name added from several invitations.
 */
export function findDuplicates(invitations: InvitationLike[]): DuplicateFlag[] {
  const active = invitations.filter((i) => i.status === "active");
  const byOwnName = new Map<string, InvitationLike[]>();
  for (const inv of active) {
    const key = normalizeName(inv.displayName);
    if (!key) continue;
    byOwnName.set(key, [...(byOwnName.get(key) ?? []), inv]);
  }
  const added = new Map<string, { inv: InvitationLike; name: string }[]>();
  for (const inv of active) {
    if (inv.rsvp?.attendance !== "yes") continue;
    for (const a of inv.rsvp.attendees) {
      if (a.isPrimary || !a.attending) continue;
      const key = normalizeName(a.name);
      if (!key) continue;
      added.set(key, [...(added.get(key) ?? []), { inv, name: a.name }]);
    }
  }
  const flags: DuplicateFlag[] = [];
  for (const [key, adders] of added) {
    for (const { inv, name } of adders) {
      const matches: DuplicateFlag["matches"] = [];
      for (const own of byOwnName.get(key) ?? []) {
        if (own.id !== inv.id) matches.push({ invitationId: own.id, name: own.displayName, kind: "own_invitation" });
      }
      for (const other of adders) {
        if (other.inv.id !== inv.id) matches.push({ invitationId: other.inv.id, name: other.inv.displayName, kind: "also_added_by" });
      }
      if (matches.length) flags.push({ addedByInvitationId: inv.id, addedByName: inv.displayName, attendeeName: name, matches });
    }
  }
  return flags;
}
