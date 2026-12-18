import { authenticateOrganizer } from "../../../src/server/access";
import type { Env } from "../../../src/server/env";
import { errors, json, readJson } from "../../../src/server/http";
import {
  clearRsvp,
  deleteAllGuestData,
  getAllRsvps,
  getEventConfig,
  getInvitation,
  getRsvp,
  insertInvitationStatement,
  listInvitations,
  replaceToken,
  saveEventConfig,
  saveRsvp,
  updateInvitation,
  type InvitationRow,
} from "../../../src/server/repo";
import { decryptToken, newLinkToken } from "../../../src/server/tokens";
import { validateEventConfig, validateGuestFields } from "../../../src/shared/guest";
import { findDuplicates, normalizeName } from "../../../src/shared/names";
import { validateRsvp } from "../../../src/shared/rsvp";
import type { AdminInvitation } from "../../../src/shared/types";

type Handler = (args: { request: Request; env: Env; email: string; params: string[] }) => Promise<Response>;

// Organizer API. Everything here requires a verified organizer (Cloudflare Access + email allowlist).
export const onRequest: PagesFunction<Env> = async ({ request, env, params }) => {
  const email = await authenticateOrganizer(request, env);
  if (!email) return errors.forbidden();

  // CSRF defence for state-changing requests: a custom header can't be sent cross-site without CORS.
  if (request.method !== "GET") {
    if (request.headers.get("X-JY-Admin") !== "1") return errors.forbidden();
    const origin = request.headers.get("Origin");
    if (origin && origin !== new URL(request.url).origin) return errors.forbidden();
  }

  const path = Array.isArray(params.path) ? params.path : params.path ? [params.path] : [];
  const route = `${request.method} /${path.map((p, i) => (i === 1 && path[0] === "invitations" ? ":id" : p)).join("/")}`;
  const handler = routes[route];
  if (!handler) return errors.notFound();
  return handler({ request, env, email, params: path });
};

async function toAdmin(env: Env, origin: string, row: InvitationRow, rsvp: Awaited<ReturnType<typeof getRsvp>>): Promise<AdminInvitation> {
  // If TOKEN_KEY was changed, old links can't be recovered: show the guest without a link
  // (the organizer can issue a new one) rather than failing the whole overview.
  const token = await decryptToken(row.token_enc, env.TOKEN_KEY).catch(() => null);
  return {
    id: row.id,
    displayName: row.display_name,
    language: row.preferred_language,
    hostSide: row.host_side,
    household: row.household,
    phone: row.phone,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    link: token ? `${origin}/invite/${token}` : "",
    rsvp: rsvp && {
      attendance: rsvp.attendance,
      version: rsvp.version,
      updatedAt: rsvp.updatedAt,
      attendees: rsvp.attendees,
      source: rsvp.source,
      updatedBy: rsvp.updatedBy,
      submittedAt: rsvp.submittedAt,
    },
  };
}

const routes: Record<string, Handler> = {
  "GET /me": async ({ email }) => json({ email }),

  "GET /overview": async ({ request, env, email }) => {
    const origin = new URL(request.url).origin;
    const [rows, rsvps, config] = await Promise.all([listInvitations(env.DB), getAllRsvps(env.DB), getEventConfig(env.DB)]);
    const invitations = await Promise.all(rows.map((r) => toAdmin(env, origin, r, rsvps.get(r.id) ?? null)));
    return json({ email, config, invitations, duplicates: findDuplicates(invitations) });
  },

  "POST /invitations": async ({ request, env }) => {
    const body = await readJson<Record<string, unknown>>(request);
    if (!body) return errors.badRequest();
    const v = validateGuestFields(body);
    if (!v.ok) return errors.badRequest({ fieldErrors: v.errors });
    const id = crypto.randomUUID();
    const t = await newLinkToken(env.TOKEN_KEY);
    await insertInvitationStatement(env.DB, id, v.value, t.hash, t.encrypted).run();
    return json({ id }, 201);
  },

  // Bulk import. With dryRun the rows are only validated and checked for likely duplicates.
  "POST /import": async ({ request, env }) => {
    const body = await readJson<{ rows?: Record<string, unknown>[]; dryRun?: boolean }>(request, 1024 * 1024);
    if (!body || !Array.isArray(body.rows) || body.rows.length === 0 || body.rows.length > 1000) return errors.badRequest();
    const existing = new Set((await listInvitations(env.DB)).map((r) => normalizeName(r.display_name)));
    const seen = new Set<string>();
    const results = body.rows.map((row, index) => {
      const v = validateGuestFields(row);
      if (!v.ok) return { index, ok: false as const, errors: v.errors };
      const key = normalizeName(v.value.displayName);
      const warnings: string[] = [];
      if (existing.has(key)) warnings.push("already_invited");
      if (seen.has(key)) warnings.push("duplicate_in_file");
      seen.add(key);
      return { index, ok: true as const, value: v.value, warnings };
    });
    const invalid = results.filter((r) => !r.ok);
    if (body.dryRun || invalid.length) return json({ dryRun: true, results, invalidCount: invalid.length }, invalid.length && !body.dryRun ? 400 : 200);

    const statements: D1PreparedStatement[] = [];
    for (const r of results) {
      if (!r.ok) continue;
      const t = await newLinkToken(env.TOKEN_KEY);
      statements.push(insertInvitationStatement(env.DB, crypto.randomUUID(), r.value, t.hash, t.encrypted));
    }
    await env.DB.batch(statements);
    return json({ created: statements.length });
  },

  "PATCH /invitations/:id": async ({ request, env, params }) => {
    const body = await readJson<Record<string, unknown>>(request);
    if (!body) return errors.badRequest();
    const v = validateGuestFields(body);
    if (!v.ok) return errors.badRequest({ fieldErrors: v.errors });
    const status = body.status === "revoked" ? "revoked" : "active";
    return (await updateInvitation(env.DB, params[1], { ...v.value, status })) ? json({ ok: true }) : errors.notFound();
  },

  // Issue a new link (e.g. if one was forwarded by mistake). The old link stops working immediately.
  "POST /invitations/:id/new-link": async ({ env, params }) => {
    const t = await newLinkToken(env.TOKEN_KEY);
    return (await replaceToken(env.DB, params[1], t.hash, t.encrypted)) ? json({ ok: true }) : errors.notFound();
  },

  // Organizer correction or offline reply. Same rules and storage as a guest's own reply.
  "PUT /invitations/:id/rsvp": async ({ request, env, email, params }) => {
    const inv = await getInvitation(env.DB, params[1]);
    if (!inv) return errors.notFound();
    const body = await readJson<Record<string, unknown>>(request);
    if (!body || typeof body.requestId !== "string" || typeof body.expectedVersion !== "number") return errors.badRequest();
    const result = validateRsvp({ attendance: body.attendance, attendees: body.attendees }, inv.display_name);
    if (!result.ok || !result.value) return errors.badRequest({ formError: result.formError, fieldErrors: result.fieldErrors });
    const outcome = await saveRsvp(env.DB, {
      invitationId: inv.id,
      expectedVersion: body.expectedVersion,
      requestId: body.requestId,
      attendance: result.value.attendance,
      attendees: result.value.attendees,
      source: "organizer",
      actor: email,
    });
    return outcome.kind === "conflict" ? errors.conflict({ rsvp: outcome.rsvp }) : json({ rsvp: outcome.rsvp });
  },

  "DELETE /invitations/:id/rsvp": async ({ env, email, params }) => {
    if (!(await getInvitation(env.DB, params[1]))) return errors.notFound();
    await clearRsvp(env.DB, params[1], email);
    return json({ ok: true });
  },

  "PUT /config": async ({ request, env, email }) => {
    const body = await readJson<Record<string, unknown>>(request);
    if (!body) return errors.badRequest();
    const v = validateEventConfig(body);
    if (!v.ok) return errors.badRequest({ field: v.error });
    await saveEventConfig(env.DB, v.value, email);
    return json({ ok: true });
  },

  "POST /delete-all": async ({ request, env }) => {
    const body = await readJson<{ confirm?: string }>(request);
    if (body?.confirm !== "DELETE ALL GUEST DATA") return errors.badRequest();
    await deleteAllGuestData(env.DB);
    return json({ ok: true });
  },
};
