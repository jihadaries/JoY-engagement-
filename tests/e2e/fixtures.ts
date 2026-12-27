import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";

// Fictional guests in the stand-in Google Sheet (scripts/sheet-mock.mjs), with fixed link codes.
export const GUESTS = {
  nour: "demoNourArabic00000001",
  alex: "demoAlexEnglish0000001",
  sara: "demoSaraHousehold00001",
  omar: "demoOmarHousehold00001",
} as const;

/** Clear a guest's reply in the stand-in sheet, so tests don't depend on their order. */
export async function resetReply(request: APIRequestContext, guest: keyof typeof GUESTS) {
  const res = await request.post("/__reset", { data: { token: GUESTS[guest] } });
  expect(res.ok(), `reset ${guest}`).toBe(true);
}

/** Every tab of the stand-in Google Sheet, as rows of values. */
export async function sheet(request: APIRequestContext): Promise<Record<string, unknown[][]>> {
  return (await request.get("/__sheet")).json();
}

export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Anything the page's security rules block shows up here: a broken font, script or request.
    page.on("console", (m) => {
      if (m.type() === "error" && /Content Security Policy/i.test(m.text())) errors.push(m.text());
    });
    await use(page);
    expect(errors, "uncaught page errors").toEqual([]);
  },
});
export { expect };

export async function openInvite(page: Page, token: string) {
  await page.goto(`/invite/#${token}`);
  await page.waitForSelector("body:not(.is-loading)");
}

export async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
