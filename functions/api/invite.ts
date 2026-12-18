import type { Env } from "../../src/server/env";
import { clientIp, errors, json, readJson } from "../../src/server/http";
import { rateLimited } from "../../src/server/ratelimit";
import { findActiveInvitationByHash, getEventConfig, getRsvp, publicConfig } from "../../src/server/repo";
import { hashToken, isWellFormedToken } from "../../src/server/tokens";
import type { InviteResponse } from "../../src/shared/types";

// POST /api/invite { token }  ->  the guest's own invitation, response and public event details.
// The token travels in the body (not the URL) to keep it out of request logs.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (await rateLimited(env.DB, "invite", clientIp(request), 30)) return errors.tooMany();
  const body = await readJson<{ token?: unknown }>(request, 1024);
  if (!body || !isWellFormedToken(body.token)) return errors.notFound();

  const invitation = await findActiveInvitationByHash(env.DB, await hashToken(body.token));
  if (!invitation) return errors.notFound();

  const [rsvp, config] = await Promise.all([getRsvp(env.DB, invitation.id), getEventConfig(env.DB)]);
  const response: InviteResponse = {
    invitation: { displayName: invitation.display_name, language: invitation.preferred_language },
    rsvp: rsvp && { attendance: rsvp.attendance, version: rsvp.version, updatedAt: rsvp.updatedAt, attendees: rsvp.attendees },
    event: publicConfig(config),
  };
  return json(response);
};
