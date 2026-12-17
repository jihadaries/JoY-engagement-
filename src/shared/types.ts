import type { RsvpRecord } from "./rsvp";

export type Lang = "ar" | "en";
export type HostSide = "jihad" | "yasser" | "both";

/** Event details the guest page may show. Everything here is public to any valid link. */
export interface PublicEventConfig {
  startTime: string; // "HH:MM", Africa/Cairo
  timeIsFinal: boolean;
  venueAr: string | null;
  venueEn: string | null;
  venueIsFinal: boolean;
  mapUrl: string | null;
  rsvpDeadline: string | null; // "YYYY-MM-DD"
}

export interface InviteResponse {
  invitation: { displayName: string; language: Lang };
  rsvp: RsvpRecord | null;
  event: PublicEventConfig;
}

export interface AdminInvitation {
  id: string;
  displayName: string;
  language: Lang;
  hostSide: HostSide;
  household: string | null;
  phone: string | null;
  notes: string | null;
  status: "active" | "revoked";
  createdAt: string;
  updatedAt: string;
  /** Empty when the link can't be recovered (e.g. TOKEN_KEY changed); issue a new link. */
  link: string;
  rsvp: (RsvpRecord & { source: string; updatedBy: string | null; submittedAt: string }) | null;
}

export interface GuestFields {
  displayName: string;
  language: Lang;
  hostSide: HostSide;
  household: string | null;
  phone: string | null;
  notes: string | null;
}
