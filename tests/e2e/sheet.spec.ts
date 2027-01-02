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

test("a slow save shows a turning ring, then asks the guest to keep the page open", async ({ page, request }) => {
  await resetReply(request, "alex");
  await openInvite(page, GUESTS.alex);
  // Hold the reply for a while, as a busy Google Sheet can.
  await page.route("**/*", async (route) => {
    const body = route.request().postData() ?? "";
    if (route.request().method() === "POST" && body.includes('"action":"rsvp"')) await new Promise((r) => setTimeout(r, 5500));
    await route.continue();
  });
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "Joyfully attending" }).check();
  await page.locator(".person").first().getByLabel("A word starting with J or Y").fill("Jasmine");
  const button = page.locator("#submit");
  await button.click();
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(button).toBeDisabled();
  await expect(page.locator("#submitHint")).toBeHidden();
  await expect(page.locator("#submitLabel")).toHaveText("Almost there, saving your reply…", { timeout: 6000 });
  await expect(page.locator("#submitHint")).toHaveText("Saving can take a few seconds. Please keep this page open.");
  await expect(page.locator("#confirmation")).toBeVisible({ timeout: 10000 });
  await expect(page.locator("#submitHint")).toBeHidden();
});

test("a guest includes a relative from their household with one tap, and the relative's own answer wins", async ({ page, request }) => {
  await resetReply(request, "sara");
  await resetReply(request, "omar");
  await openInvite(page, GUESTS.sara);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "يسعدنا الحضور" }).check();
  const omar = page.locator("#householdMembers").getByRole("button", { name: /عمر/ });
  await expect(omar).toHaveAttribute("aria-pressed", "false");
  await omar.click();
  await expect(omar).toHaveAttribute("aria-pressed", "true");
  // His card has his name as a heading, not a field to type in, and his own word.
  const card = page.locator(".person").nth(1);
  await expect(card.locator("strong")).toHaveText("عمر");
  await expect(card.getByLabel("الاسم")).toHaveCount(0);
  await card.getByLabel("كلمة تبدأ بحرف «ج» أو «ي»").fill("يمامة");
  // Tapping again takes him out; once more puts him back.
  await omar.click();
  await expect(page.locator(".person")).toHaveCount(1);
  await omar.click();
  await page.getByRole("button", { name: "تأكيد الرد (٢)" }).click();
  await expect(page.locator("#confirmation")).toBeVisible();

  let tabs = await sheet(request);
  let [header, ...rows] = tabs.Guests as string[][];
  const row = (name: string) => rows.find((r) => r[header.indexOf("Name")] === name)!;
  expect(row("سارة")[header.indexOf("Who's coming")]).toBe("سارة, عمر");
  expect(row("عمر")[header.indexOf("Status")]).toBe("With سارة");
  expect(tabs.Attending).toContainEqual(expect.arrayContaining([row("عمر")[header.indexOf("Guest ID")], "عمر", "سارة", "No"]));

  // His own link says Sara included him, and Sara has replied herself.
  // A fresh load, as from the link itself (an open page keeps its own code after the #).
  const reopen = async (token: string) => {
    await page.goto("about:blank");
    await openInvite(page, token);
  };
  await reopen(GUESTS.omar);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await expect(page.locator("#includedNote")).toContainText("سارة");
  await page.getByRole("radio", { name: "يسعدنا الحضور" }).check();
  const sara = page.locator("#householdMembers").getByRole("button", { name: /سارة/ });
  await expect(sara).toBeDisabled();
  await expect(sara).toContainText("تم الرد");
  await page.getByRole("radio", { name: "لن نتمكن من الحضور" }).check();
  await page.getByRole("button", { name: "تأكيد الرد" }).click();
  await expect(page.locator("#confirmation")).toBeVisible();

  tabs = await sheet(request);
  [header, ...rows] = tabs.Guests as string[][];
  expect(row("عمر")[header.indexOf("Status")]).toBe("Declined");
  expect(row("سارة")[header.indexOf("Who's coming")]).toBe("سارة");

  // Sara's page now shows him as having replied, and can't add him back.
  await reopen(GUESTS.sara);
  await page.locator("#edit").click();
  await expect(page.locator("#householdMembers").getByRole("button", { name: /عمر/ })).toBeDisabled();
  await expect(page.locator(".person")).toHaveCount(1);

  await resetReply(request, "sara");
  await resetReply(request, "omar");
});
