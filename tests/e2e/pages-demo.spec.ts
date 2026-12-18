import { expect, noHorizontalOverflow, test } from "./fixtures";

// The GitHub Pages demo in docs/ (npm run build:pages): sample guests, replies kept in the browser.
const DEMO = `http://127.0.0.1:${process.env.E2E_PAGES_PORT ?? 8791}/JoY-engagement-/`;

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
