import type { Env } from "../../src/server/env";
import { clientIp, errors, json, readJson } from "../../src/server/http";
import { rateLimited } from "../../src/server/ratelimit";
import { findActiveInvitationByHash, saveRsvp } from "../../src/server/repo";
import { hashToken, isWellFormedToken } from "../../src/server/tokens";
import { validateRsvp } from "../../src/shared/rsvp";

interface Body {
  token?: unknown;
  requestId?: unknown;
  expectedVersion?: unknown;
  attendance?: unknown;
  attendees?: unknown;
}

// PUT /api/rsvp  ->  create or replace this invitation's one current response.
export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  if (await rateLimited(env.DB, "rsvp", clientIp(request), 20)) return errors.tooMany();
  const body = await readJson<Body>(request);
  if (!body || !isWellFormedToken(body.token)) return errors.notFound();
  if (typeof body.requestId !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(body.requestId)) return errors.badRequest();
  if (typeof body.expectedVersion !== "number" || !Number.isInteger(body.expectedVersion) || body.expectedVersion < 0) return errors.badRequest();

  const invitation = await findActiveInvitationByHash(env.DB, await hashToken(body.token));
  if (!invitation) return errors.notFound();

  const result = validateRsvp({ attendance: body.attendance, attendees: body.attendees }, invitation.display_name);
  if (!result.ok || !result.value) return errors.badRequest({ formError: result.formError, fieldErrors: result.fieldErrors });

  const outcome = await saveRsvp(env.DB, {
    invitationId: invitation.id,
    expectedVersion: body.expectedVersion,
    requestId: body.requestId,
    attendance: result.value.attendance,
    attendees: result.value.attendees,
    source: "guest",
    actor: "guest",
  });
  const strip = (r: typeof outcome.rsvp) => r && { attendance: r.attendance, version: r.version, updatedAt: r.updatedAt, attendees: r.attendees };
  if (outcome.kind === "conflict") return errors.conflict({ rsvp: strip(outcome.rsvp) });
  return json({ rsvp: strip(outcome.rsvp) });
};
