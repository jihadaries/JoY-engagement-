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

/**
 * Someone else in the guest's household (the same Household in the sheet), whom the guest may
 * include in their reply by tapping their name.
 * - open: free to include (or already included by this guest).
 * - replied: has replied from their own link; only they can answer for themselves.
 * - with: already included by another member of the household, named in `withName`.
 */
export interface HouseholdMember {
  id: string;
  name: string;
  state: "open" | "replied" | "with";
  withName?: string;
}

export interface InviteResponse {
  invitation: { displayName: string; language: Lang };
  rsvp: RsvpRecord | null;
  event: PublicEventConfig;
  /** The rest of the guest's household. Empty when they have none. */
  household: HouseholdMember[];
  /** Who included this guest in their reply, while the guest hasn't replied themselves. */
  includedBy: string | null;
}
