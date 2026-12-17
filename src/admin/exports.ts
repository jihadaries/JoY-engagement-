// Organizer exports. One row per attending person for the game and meal counts, plus a
// one-row-per-invitation summary (including declined and pending) and a WhatsApp link sheet.
import { headcount } from "../shared/rsvp";
import type { AdminInvitation, Lang } from "../shared/types";

const SIDE = { jihad: "Jihad", yasser: "Yasser", both: "Both" } as const;

export function statusOf(inv: AdminInvitation): "Revoked" | "Attending" | "Declined" | "Pending" {
  if (inv.status === "revoked") return "Revoked";
  if (!inv.rsvp) return "Pending";
  return inv.rsvp.attendance === "yes" ? "Attending" : "Declined";
}

export function attendeeRows(invitations: AdminInvitation[]): (string | number)[][] {
  const rows: (string | number)[][] = [
    ["Invitation ID", "Invited guest", "Household", "Host side", "Attendee name", "Main guest?", "Word for Yasser", "Word for Jihad", "Last updated"],
  ];
  for (const inv of invitations) {
    if (inv.status !== "active" || inv.rsvp?.attendance !== "yes") continue;
    for (const a of inv.rsvp.attendees) {
      if (!a.attending) continue; // non-attending representatives are not part of the game or meals
      rows.push([inv.id, inv.displayName, inv.household ?? "", SIDE[inv.hostSide], a.name, a.isPrimary ? "Yes" : "No", a.wordForYasser ?? "", a.wordForJihad ?? "", inv.rsvp.updatedAt]);
    }
  }
  return rows;
}

export function summaryRows(invitations: AdminInvitation[], duplicateIds: Set<string>): (string | number)[][] {
  const rows: (string | number)[][] = [
    ["Invitation ID", "Name", "Household", "Host side", "Language", "Phone", "Status", "People attending", "Answered by organizer", "Last updated", "Possible duplicate", "Notes"],
  ];
  for (const inv of invitations) {
    rows.push([
      inv.id,
      inv.displayName,
      inv.household ?? "",
      SIDE[inv.hostSide],
      inv.language === "ar" ? "Arabic" : "English",
      inv.phone ? `+${inv.phone}` : "",
      statusOf(inv),
      inv.status === "active" ? headcount(inv.rsvp) : 0,
      inv.rsvp?.source === "organizer" ? inv.rsvp.updatedBy ?? "Yes" : "",
      inv.rsvp?.updatedAt ?? "",
      duplicateIds.has(inv.id) ? "Check" : "",
      inv.notes ?? "",
    ]);
  }
  return rows;
}

// NEW copy: the WhatsApp message is not in the brief and needs the couple's approval.
export function whatsappMessage(inv: Pick<AdminInvitation, "displayName" | "language" | "link">): string {
  const byLang: Record<Lang, string> = {
    ar: `السلام عليكم ${inv.displayName} 🌿\nيسعدنا أن ندعوك لمشاركتنا فرحة خطوبتنا.\nهذه دعوتك الخاصة:\n${inv.link}\n\nجهاد وياسر`,
    en: `Dear ${inv.displayName} 🌿\nWe would love for you to join us in celebrating our engagement.\nHere is your personal invitation:\n${inv.link}\n\nJihad & Yasser`,
  };
  return byLang[inv.language];
}

export function whatsappUrl(inv: AdminInvitation): string {
  const text = encodeURIComponent(whatsappMessage(inv));
  return inv.phone ? `https://wa.me/${inv.phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function linkRows(invitations: AdminInvitation[]): string[][] {
  const rows = [["Name", "Phone", "Language", "Household", "Link", "WhatsApp message", "Open in WhatsApp"]];
  for (const inv of invitations) {
    if (inv.status !== "active" || !inv.link) continue;
    rows.push([inv.displayName, inv.phone ? `+${inv.phone}` : "", inv.language, inv.household ?? "", inv.link, whatsappMessage(inv), whatsappUrl(inv)]);
  }
  return rows;
}

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
