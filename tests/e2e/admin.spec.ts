import { readFile } from "node:fs/promises";
import { GUESTS, expect, openInvite, reply, resetReply, test } from "./fixtures";

// Locally, /admin uses the DEV_ADMIN_EMAIL bypass (localhost only). In production it sits
// behind Cloudflare Access and the server re-checks the signed Access token and email.

test("organizer sees replies, duplicate flags and can export", async ({ page, request, clientIp }) => {
  await reply(request, "nour", clientIp, "no");
  await reply(request, "alex", clientIp, "yes", [{ attending: true, wordForYasser: "=1+1" }, { name: "Sam", attending: true }]);
  await resetReply(request, "sara");
  // Sara adds Omar, who also has his own invitation.
  await openInvite(page, GUESTS.sara);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "يسعدنا الحضور" }).check();
  await page.getByRole("button", { name: "إضافة شخص آخر" }).click();
  await page.locator(".person").last().getByLabel("الاسم").fill("عُمر");
  await page.getByRole("button", { name: "تأكيد الرد" }).click();
  await expect(page.locator("#confirmation")).toBeVisible();

  await page.goto("/admin/");
  await expect(page.getByText("Possibly counted twice")).toBeVisible();
  await expect(page.locator("table")).toContainText("سارة");
  await expect(page.locator("table")).toContainText("Alex");

  await page.getByRole("button", { name: "Export" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Attendees.*CSV/i }).click()]);
  const csv = await readFile(await download.path(), "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("عُمر");
  expect(csv).toContain("Sam");
  expect(csv).toContain("'=1+1"); // formula-looking words are neutralised in CSV
  expect(csv).not.toContain("نور"); // declined guests aren't in the attendee list
});
