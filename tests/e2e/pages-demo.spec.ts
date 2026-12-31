import { expect, noHorizontalOverflow, test } from "./fixtures";

// GitHub Pages as published from docs/: the live invitation at /JoY-engagement-invitation/, the demo (npm run build:pages)
// at /JoY-engagement-invitation/demo/ with sample guests and replies kept in the browser, and a preview at /JoY-engagement-invitation/preview/.
const SITE = `http://127.0.0.1:${process.env.E2E_PAGES_PORT ?? 8791}/JoY-engagement-invitation/`;
const DEMO = `${SITE}demo/`;

test("GitHub Pages demo works offline from the server, with sample guests only", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));

  await page.goto(DEMO);
  await page.waitForSelector("body:not(.is-loading)");
  await expect(page.locator("#welcome")).toHaveText("نور");
  await expect(page.locator(".demo-badge")).toBeVisible();
  await noHorizontalOverflow(page);
  await expect(page.locator("#eventVenue")).toHaveText("قاعة ماجيك");
  await expect(page.locator("#eventMapLink")).toHaveAttribute("href", "https://maps.app.goo.gl/VGUUFJAd8WaHbZ1i6");

  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "يسعدنا الحضور" }).check();
  await page.getByRole("button", { name: "إضافة شخص آخر" }).click();
  await page.locator(".person").nth(1).getByLabel("الاسم").fill("ليلى");
  await page.getByRole("button", { name: "تأكيد الرد" }).click();
  await expect(page.locator("#confirmation")).toBeVisible();
  await expect(page.locator("#confirmationCount")).toContainText("٢");

  await page.reload();
  await expect(page.locator("#confirmation")).toBeVisible();

  await page.locator(".demo-tools summary").click();
  await page.getByRole("link", { name: "Alex (English)" }).click();
  await expect(page.locator("#welcome")).toHaveText("Alex");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#eventVenue")).toHaveText("Magic Hall");

  await page.goto(`${DEMO}?guest=unknown`);
  await expect(page.locator("#invalid")).toBeVisible();

  expect(requests.filter((u) => !u.startsWith(DEMO))).toEqual([]);
});

test("the preview of the new story sits beside the demo, and stays offline", async ({ page }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(`${SITE}preview/`);
  await page.waitForSelector("body:not(.is-loading)");
  await expect(page.locator("#welcome")).toHaveText("نور");
  await noHorizontalOverflow(page);
  // Scroll through the story: the monogram forms and the tagline appears under it.
  const story = await page.locator("#story").boundingBox();
  for (let y = 0; y <= story!.height; y += 300) {
    await page.evaluate((top) => window.scrollTo(0, top), story!.y + y);
    await page.waitForTimeout(30);
  }
  await page.locator(".last-chapter .tagline").scrollIntoViewIfNeeded();
  await expect(page.locator(".tagline-line").first()).toHaveCSS("opacity", "1");
  await expect(page.locator(".last-chapter .tagline")).toContainText("ومعها يكتملُ اليُسر");
  // The venue's two lines, and the progress vine that has grown to the end with all its leaves.
  await expect(page.locator("#eventVenue span")).toHaveText(["قاعة ماجيك", "دار ضباط المهندسين بحلوان"]);
  await expect(page.locator("#eventTime")).toHaveText("٣:٠٠ مساءً");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.locator(".vine-progress .is-open").count()).toBe(14);

  expect(errors).toEqual([]);
  expect(requests.filter((u) => !u.startsWith(`${SITE}preview/`))).toEqual([]);
});

test("the top-level address is the live invitation, not the demo", async ({ page, request }) => {
  const html = await (await request.get(SITE)).text();
  expect(html).toContain('http-equiv="Content-Security-Policy"');
  expect(html).toContain('property="og:url" content="https://jihadaries.github.io/JoY-engagement-invitation/"');
  expect(html).not.toContain("demo-badge");
  // WhatsApp's preview picture, at an absolute address that exists.
  expect(html).toContain('property="og:image" content="https://jihadaries.github.io/JoY-engagement-invitation/og-card.jpg"');
  const picture = await request.get(`${SITE}og-card.jpg`);
  expect(picture.headers()["content-type"]).toContain("image/jpeg");
  expect((await picture.body()).length).toBeLessThan(300_000);
  // Without a guest's code it asks nothing of the sheet and shows the invalid-link screen.
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(SITE);
  await expect(page.locator("#invalid")).toBeVisible();
  expect(requests.filter((u) => !u.startsWith(SITE))).toEqual([]);
});
