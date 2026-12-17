import type { Attendee, RsvpRecord } from "../shared/rsvp";
import type { GuestFields, HostSide, Lang, PublicEventConfig } from "../shared/types";
import { nowIso } from "./http";

export interface InvitationRow {
  id: string;
  token_hash: string;
  token_enc: string;
  display_name: string;
  preferred_language: Lang;
  host_side: HostSide;
  household: string | null;
  phone: string | null;
  notes: string | null;
  status: "active" | "revoked";
  created_at: string;
  updated_at: string;
}

interface RsvpRow {
  invitation_id: string;
  attendance: "yes" | "no";
  version: number;
  last_request_id: string | null;
  source: string;
  updated_by: string | null;
  submitted_at: string;
  updated_at: string;
}

interface AttendeeRow {
  invitation_id: string;
  position: number;
  display_name: string;
  is_primary: number;
  attending: number;
  word_for_yasser: string | null;
  word_for_jihad: string | null;
}

export type StoredRsvp = RsvpRecord & { lastRequestId: string | null; source: string; updatedBy: string | null; submittedAt: string };

export async function findActiveInvitationByHash(db: D1Database, hash: string): Promise<InvitationRow | null> {
  return db.prepare("SELECT * FROM invitation WHERE token_hash = ?1 AND status = 'active'").bind(hash).first<InvitationRow>();
}

export async function getInvitation(db: D1Database, id: string): Promise<InvitationRow | null> {
  return db.prepare("SELECT * FROM invitation WHERE id = ?1").bind(id).first<InvitationRow>();
}

function toAttendee(r: AttendeeRow): Attendee {
  return {
    name: r.display_name,
    isPrimary: !!r.is_primary,
    attending: !!r.attending,
    wordForYasser: r.word_for_yasser,
    wordForJihad: r.word_for_jihad,
  };
}

function toRsvp(row: RsvpRow, attendees: AttendeeRow[]): StoredRsvp {
  return {
    attendance: row.attendance,
    version: row.version,
    updatedAt: row.updated_at,
    attendees: attendees.sort((a, b) => a.position - b.position).map(toAttendee),
    lastRequestId: row.last_request_id,
    source: row.source,
    updatedBy: row.updated_by,
    submittedAt: row.submitted_at,
  };
}

export async function getRsvp(db: D1Database, invitationId: string): Promise<StoredRsvp | null> {
  const [rsvp, attendees] = await db.batch([
    db.prepare("SELECT * FROM rsvp WHERE invitation_id = ?1").bind(invitationId),
    db.prepare("SELECT * FROM attendee WHERE invitation_id = ?1 ORDER BY position").bind(invitationId),
  ]);
  const row = (rsvp.results as RsvpRow[])[0];
  return row ? toRsvp(row, attendees.results as AttendeeRow[]) : null;
}

export async function getAllRsvps(db: D1Database): Promise<Map<string, StoredRsvp>> {
  const [rsvps, attendees] = await db.batch([db.prepare("SELECT * FROM rsvp"), db.prepare("SELECT * FROM attendee ORDER BY invitation_id, position")]);
  const byInvitation = new Map<string, AttendeeRow[]>();
  for (const a of attendees.results as AttendeeRow[]) byInvitation.set(a.invitation_id, [...(byInvitation.get(a.invitation_id) ?? []), a]);
  const out = new Map<string, StoredRsvp>();
  for (const r of rsvps.results as RsvpRow[]) out.set(r.invitation_id, toRsvp(r, byInvitation.get(r.invitation_id) ?? []));
  return out;
}

export type SaveOutcome =
  | { kind: "saved"; rsvp: StoredRsvp }
  | { kind: "conflict"; rsvp: StoredRsvp | null };

/**
 * Save the one current response for an invitation, atomically.
 *
 * Every statement in the batch is guarded by (version = new, last_request_id = this request),
 * so if another device saved first, nothing of this request is applied and we report a conflict.
 * A retry of a request that already succeeded (same requestId) is returned as saved.
 */
export async function saveRsvp(
  db: D1Database,
  args: {
    invitationId: string;
    expectedVersion: number;
    requestId: string;
    attendance: "yes" | "no";
    attendees: Attendee[];
    source: "guest" | "organizer";
    actor: string;
  },
): Promise<SaveOutcome> {
  const current = await getRsvp(db, args.invitationId);
  if (current && current.lastRequestId === args.requestId) return { kind: "saved", rsvp: current };
  const currentVersion = current?.version ?? 0;
  if (currentVersion !== args.expectedVersion) return { kind: "conflict", rsvp: current };

  const now = nowIso();
  const newVersion = currentVersion + 1;
  const guard = "(SELECT version FROM rsvp WHERE invitation_id = ?1) = ?2 AND (SELECT last_request_id FROM rsvp WHERE invitation_id = ?1) = ?3";
  const updatedBy = args.source === "organizer" ? args.actor : null;

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO rsvp (invitation_id, attendance, version, last_request_id, source, updated_by, submitted_at, updated_at)
         VALUES (?1, ?2, 1, ?3, ?4, ?5, ?6, ?6)
         ON CONFLICT(invitation_id) DO UPDATE SET
           attendance = excluded.attendance, version = rsvp.version + 1, last_request_id = excluded.last_request_id,
           source = excluded.source, updated_by = excluded.updated_by, updated_at = excluded.updated_at
         WHERE rsvp.version = ?7`,
      )
      .bind(args.invitationId, args.attendance, args.requestId, args.source, updatedBy, now, args.expectedVersion),
    db.prepare(`DELETE FROM attendee WHERE invitation_id = ?1 AND ${guard}`).bind(args.invitationId, newVersion, args.requestId),
  ];
  args.attendees.forEach((a, position) => {
    statements.push(
      db
        .prepare(
          `INSERT INTO attendee (id, invitation_id, position, display_name, is_primary, attending, word_for_yasser, word_for_jihad)
           SELECT ?4, ?1, ?5, ?6, ?7, ?8, ?9, ?10 WHERE ${guard}`,
        )
        .bind(args.invitationId, newVersion, args.requestId, crypto.randomUUID(), position, a.name, a.isPrimary ? 1 : 0, a.attending ? 1 : 0, a.wordForYasser, a.wordForJihad),
    );
  });
  statements.push(
    db
      .prepare(`INSERT INTO rsvp_audit (invitation_id, at, actor, action, snapshot) SELECT ?1, ?4, ?5, ?6, ?7 WHERE ${guard}`)
      .bind(
        args.invitationId,
        newVersion,
        args.requestId,
        now,
        args.actor,
        args.source === "organizer" ? "organizer_edit" : "submit",
        JSON.stringify({ attendance: args.attendance, attendees: args.attendees }),
      ),
  );
  await db.batch(statements);

  const saved = await getRsvp(db, args.invitationId);
  if (saved && saved.lastRequestId === args.requestId) return { kind: "saved", rsvp: saved };
  return { kind: "conflict", rsvp: saved };
}

export async function clearRsvp(db: D1Database, invitationId: string, actor: string): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM attendee WHERE invitation_id = ?1").bind(invitationId),
    db.prepare("DELETE FROM rsvp WHERE invitation_id = ?1").bind(invitationId),
    db.prepare("INSERT INTO rsvp_audit (invitation_id, at, actor, action, snapshot) VALUES (?1, ?2, ?3, 'organizer_clear', NULL)").bind(invitationId, nowIso(), actor),
  ]);
}

interface ConfigRow {
  start_time: string;
  time_is_final: number;
  venue_ar: string | null;
  venue_en: string | null;
  venue_is_final: number;
  map_url: string | null;
  rsvp_deadline: string | null;
  updated_at: string | null;
  updated_by: string | null;
}

export async function getEventConfig(db: D1Database): Promise<PublicEventConfig & { updatedAt: string | null; updatedBy: string | null }> {
  const r = await db.prepare("SELECT * FROM event_config WHERE id = 1").first<ConfigRow>();
  if (!r) throw new Error("event_config row missing: run migrations");
  return {
    startTime: r.start_time,
    timeIsFinal: !!r.time_is_final,
    venueAr: r.venue_ar,
    venueEn: r.venue_en,
    venueIsFinal: !!r.venue_is_final,
    mapUrl: r.map_url,
    rsvpDeadline: r.rsvp_deadline,
    updatedAt: r.updated_at,
    updatedBy: r.updated_by,
  };
}

/** What a guest may see: provisional venue text and map links are never exposed early. */
export function publicConfig(c: PublicEventConfig): PublicEventConfig {
  const venueFinal = c.venueIsFinal && !!(c.venueAr || c.venueEn);
  return {
    startTime: c.startTime,
    timeIsFinal: c.timeIsFinal,
    venueAr: venueFinal ? c.venueAr : null,
    venueEn: venueFinal ? c.venueEn : null,
    venueIsFinal: venueFinal,
    mapUrl: venueFinal ? c.mapUrl : null,
    rsvpDeadline: c.rsvpDeadline,
  };
}

export async function saveEventConfig(db: D1Database, c: PublicEventConfig, actor: string): Promise<void> {
  await db
    .prepare(
      `UPDATE event_config SET start_time = ?1, time_is_final = ?2, venue_ar = ?3, venue_en = ?4, venue_is_final = ?5,
       map_url = ?6, rsvp_deadline = ?7, updated_at = ?8, updated_by = ?9 WHERE id = 1`,
    )
    .bind(c.startTime, c.timeIsFinal ? 1 : 0, c.venueAr, c.venueEn, c.venueIsFinal ? 1 : 0, c.mapUrl, c.rsvpDeadline, nowIso(), actor)
    .run();
}

export async function listInvitations(db: D1Database): Promise<InvitationRow[]> {
  const r = await db.prepare("SELECT * FROM invitation ORDER BY created_at, display_name").all<InvitationRow>();
  return r.results;
}

export function insertInvitationStatement(db: D1Database, id: string, g: GuestFields, tokenHash: string, tokenEnc: string): D1PreparedStatement {
  const now = nowIso();
  return db
    .prepare(
      `INSERT INTO invitation (id, token_hash, token_enc, display_name, preferred_language, host_side, household, phone, notes, status, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'active', ?10, ?10)`,
    )
    .bind(id, tokenHash, tokenEnc, g.displayName, g.language, g.hostSide, g.household, g.phone, g.notes, now);
}

export async function updateInvitation(db: D1Database, id: string, g: GuestFields & { status: "active" | "revoked" }): Promise<boolean> {
  const r = await db
    .prepare(
      `UPDATE invitation SET display_name = ?2, preferred_language = ?3, host_side = ?4, household = ?5, phone = ?6, notes = ?7,
       status = ?8, updated_at = ?9 WHERE id = ?1`,
    )
    .bind(id, g.displayName, g.language, g.hostSide, g.household, g.phone, g.notes, g.status, nowIso())
    .run();
  return (r.meta.changes ?? 0) > 0;
}

export async function replaceToken(db: D1Database, id: string, hash: string, enc: string): Promise<boolean> {
  const r = await db.prepare("UPDATE invitation SET token_hash = ?2, token_enc = ?3, updated_at = ?4 WHERE id = ?1").bind(id, hash, enc, nowIso()).run();
  return (r.meta.changes ?? 0) > 0;
}

/** Deletes every guest record. Event settings are kept. */
export async function deleteAllGuestData(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM attendee"),
    db.prepare("DELETE FROM rsvp"),
    db.prepare("DELETE FROM rsvp_audit"),
    db.prepare("DELETE FROM invitation"),
    db.prepare("DELETE FROM rate_limit"),
  ]);
}
