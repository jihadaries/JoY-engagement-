import { GUESTS, expect, openInvite, resetReply, sheet, test } from "./fixtures";

test("the page itself holds no guest data and locks down what it may load", async ({ request }) => {
  const res = await request.get("/invite/");
  expect(res.status()).toBe(200);
  const html = await res.text();
  for (const secret of ["نور", "Alex", "سارة", GUESTS.nour]) expect(html).not.toContain(secret);
  expect(html).toContain('http-equiv="Content-Security-Policy"');
  expect(html).toMatch(/connect-src http:\/\/127\.0\.0\.1:\d+ https:\/\/script\.googleusercontent\.com/);
  expect(html).toContain('name="robots" content="noindex');
  expect(html).toContain('name="referrer" content="no-referrer"');
});

test("the link code only travels to the sheet, in the request body", async ({ page, request }) => {
  await resetReply(request, "sara");
  const urls: string[] = [];
  const bodies: string[] = [];
  page.on("request", (r) => {
    urls.push(r.url());
    if (r.method() === "POST") bodies.push(r.postData() ?? "");
  });
  await openInvite(page, GUESTS.sara);
  await expect(page.locator("#welcome")).toHaveText("سارة");
  // The address bar keeps the code (it's after the #, which browsers never send to a server).
  expect(urls.filter((u) => u.includes(GUESTS.sara))).toEqual([]);
  expect(bodies).toEqual([JSON.stringify({ action: "invite", token: GUESTS.sara })]);
});

test("an in-page link keeps the guest's code in the address, so a reload still works", async ({ page }) => {
  await openInvite(page, GUESTS.nour);
  await page.locator("#skipDetails").evaluate((a) => ((a as HTMLAnchorElement).hidden = false));
  await page.locator(".event-actions a[href='#rsvp']").click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe(`#${GUESTS.nour}`);
  await page.reload();
  await page.waitForSelector("body:not(.is-loading)");
  await expect(page.locator("#welcome")).toHaveText("نور");
});

test("a reply from the page lands in the sheet's tabs", async ({ page, request }) => {
  await resetReply(request, "alex");
  await openInvite(page, GUESTS.alex);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "Joyfully attending" }).check();
  await page.locator(".person").first().getByLabel("A word starting with J or Y").fill("Jasmine");
  await page.getByRole("button", { name: "Add another person" }).click();
  await page.locator(".person").nth(1).getByLabel("Name").fill("Sam");
  await page.getByRole("button", { name: /Confirm response/ }).click();
  await expect(page.locator("#confirmation")).toBeVisible();
  await expect(page.locator("#confirmationNames")).toHaveText("Joining: Alex, Sam");

  const tabs = await sheet(request);
  const [header, ...rows] = tabs.Guests as string[][];
  const alex = rows.find((r) => r[header.indexOf("Name")] === "Alex")!;
  expect(alex[header.indexOf("Status")]).toBe("Attending");
  expect(alex[header.indexOf("Who's coming")]).toBe("Alex, Sam");
  expect(alex[header.indexOf("Words")]).toBe("Alex: Jasmine");
  expect(tabs.Attending).toContainEqual(expect.arrayContaining(["Sam", "Alex", "No"]));
  expect(tabs.Words).toContainEqual([alex[header.indexOf("Guest ID")], "Alex", "", "Jasmine", "Attending", expect.any(String)]);
  expect((tabs.Log as string[][]).at(-1)!.slice(1)).toEqual(["Alex", "Replied", "Attending, 2 people"]);
});
