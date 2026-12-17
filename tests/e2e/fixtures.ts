import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";

// Fictional seeded guests (scripts/seed-dev.mjs).
export const GUESTS = {
  nour: "demoNourArabic00000001",
  alex: "demoAlexEnglish0000001",
  sara: "demoSaraHousehold00001",
  omar: "demoOmarHousehold00001",
} as const;
const IDS: Record<keyof typeof GUESTS, string> = {
  nour: "11111111-1111-4111-8111-111111111111",
  alex: "22222222-2222-4222-8222-222222222222",
  sara: "33333333-3333-4333-8333-333333333333",
  omar: "44444444-4444-4444-8444-444444444444",
};

/** Clear a guest's reply through the organizer API (local dev bypass), so tests don't depend on order. */
export async function resetReply(request: APIRequestContext, guest: keyof typeof GUESTS) {
  const res = await request.delete(`/api/admin/invitations/${IDS[guest]}/rsvp`, { headers: { "X-JY-Admin": "1" } });
  expect(res.ok(), `reset ${guest}`).toBe(true);
}

/** Store a reply directly through the guest API. */
export async function reply(request: APIRequestContext, guest: keyof typeof GUESTS, clientIp: string, attendance: "yes" | "no", attendees: object[] = []) {
  const headers = { "CF-Connecting-IP": clientIp };
  const current = await (await request.post("/api/invite", { data: { token: GUESTS[guest] }, headers })).json();
  const res = await request.put("/api/rsvp", {
    data: { token: GUESTS[guest], requestId: `e2e-${guest}-${Date.now()}`, expectedVersion: current.rsvp?.version ?? 0, attendance, attendees },
    headers,
  });
  expect(res.ok(), `reply ${guest}`).toBe(true);
}

// Random per worker: Playwright starts a new worker after a failure, and the server keeps its counters.
const prefix = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
let ip = 0;
/** Each test gets its own client IP locally, so rate limits from one test don't affect the next. */
export const test = base.extend<{ clientIp: string }>({
  clientIp: async ({}, use) => use(`${prefix}.${++ip}`),
  page: async ({ page, clientIp }, use) => {
    await page.setExtraHTTPHeaders({ "CF-Connecting-IP": clientIp });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await use(page);
    expect(errors, "uncaught page errors").toEqual([]);
  },
});
export { expect };

export async function openInvite(page: Page, token: string) {
  await page.goto(`/invite/${token}`);
  await page.waitForSelector("body:not(.is-loading)");
}

export async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
