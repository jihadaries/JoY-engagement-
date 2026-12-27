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
