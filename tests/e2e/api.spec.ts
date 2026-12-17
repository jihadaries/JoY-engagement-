import { GUESTS, expect, resetReply, test } from "./fixtures";

test("security headers and a generic social preview", async ({ request }) => {
  const res = await request.get(`/invite/${GUESTS.nour}`);
  expect(res.status()).toBe(200);
  const h = res.headers();
  expect(h["x-robots-tag"]).toContain("noindex");
  expect(h["referrer-policy"]).toBe("no-referrer");
  expect(h["content-security-policy"]).toContain("default-src 'self'");
  expect(h["cache-control"]).toContain("private");
  const html = await res.text();
  expect(html).not.toContain("نور");
  expect(html).not.toContain(GUESTS.nour);
  expect(html).toMatch(/property="og:image" content="http:\/\/127\.0\.0\.1:\d+\/og\.jpg"/);
});

test("a link only sees its own invitation", async ({ request, clientIp }) => {
  const headers = { "CF-Connecting-IP": clientIp };
  const res = await request.post("/api/invite", { data: { token: GUESTS.sara }, headers });
  expect(res.ok()).toBe(true);
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(["event", "invitation", "rsvp"]);
  expect(body.invitation).toEqual({ displayName: "سارة", language: "ar" });
  const text = JSON.stringify(body);
  for (const other of ["نور", "Alex", "ليلى", "عائلة"]) expect(text).not.toContain(other); // other guests and households
  for (const field of ["household", "phone", "hostSide", "notes", "token", "id"]) expect(text).not.toContain(`"${field}"`);
  // Venue and map stay hidden until marked final.
  expect(body.event.venueAr).toBeNull();
  expect(body.event.mapUrl).toBeNull();
});

test("replays are idempotent and stale edits conflict", async ({ request, clientIp }) => {
  await resetReply(request, "nour");
  const headers = { "CF-Connecting-IP": clientIp };
  const current = await (await request.post("/api/invite", { data: { token: GUESTS.nour }, headers })).json();
  const expectedVersion = current.rsvp?.version ?? 0;
  const body = { token: GUESTS.nour, requestId: `e2e-${Date.now()}`, expectedVersion, attendance: "no", attendees: [] };
  const first = await request.put("/api/rsvp", { data: body, headers });
  expect(first.status()).toBe(200);
  const replay = await request.put("/api/rsvp", { data: body, headers });
  expect(replay.status()).toBe(200);
  expect((await replay.json()).rsvp.version).toBe((await first.json()).rsvp.version);
  const stale = await request.put("/api/rsvp", { data: { ...body, requestId: `e2e-stale-${Date.now()}` }, headers });
  expect(stale.status()).toBe(409);
});

test("the server enforces validation, not just the page", async ({ request, clientIp }) => {
  await resetReply(request, "nour");
  const headers = { "CF-Connecting-IP": clientIp };
  const current = await (await request.post("/api/invite", { data: { token: GUESTS.nour }, headers })).json();
  const base = { token: GUESTS.nour, expectedVersion: current.rsvp?.version ?? 0, attendance: "yes" };
  const nobody = await request.put("/api/rsvp", { data: { ...base, requestId: `e2e-a-${Date.now()}`, attendees: [{ attending: false }] }, headers });
  expect(nobody.status()).toBe(400);
  const blank = await request.put("/api/rsvp", {
    data: { ...base, requestId: `e2e-b-${Date.now()}`, attendees: [{ attending: true }, { name: " ", attending: true }] },
    headers,
  });
  expect(blank.status()).toBe(400);
  expect((await blank.json()).detail.fieldErrors).toEqual({ "1.name": "name_required" });
  const bad = await request.put("/api/rsvp", { data: { token: "doesNotExist0000000000", requestId: `e2e-c-${Date.now()}`, expectedVersion: 0, attendance: "no", attendees: [] }, headers });
  expect(bad.status()).toBe(404);
});

test("invitation lookups are rate limited per client", async ({ request, clientIp }) => {
  const headers = { "CF-Connecting-IP": clientIp };
  const codes: number[] = [];
  for (let i = 0; i < 32; i++) codes.push((await request.post("/api/invite", { data: { token: "doesNotExist0000000000" }, headers })).status());
  expect(codes.slice(0, 30).every((c) => c === 404)).toBe(true);
  expect(codes.at(-1)).toBe(429);
});

test("organizer API refuses cross-site writes", async ({ request }) => {
  const res = await request.post("/api/admin/invitations", { data: { displayName: "X" } });
  expect(res.status()).toBe(403);
});
