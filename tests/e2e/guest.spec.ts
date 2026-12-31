import { GUESTS, expect, noHorizontalOverflow, openInvite, resetReply, test } from "./fixtures";

test("Arabic guest sees their name, opens the envelope and declines", async ({ page, request }) => {
  await resetReply(request, "nour");
  await openInvite(page, GUESTS.nour);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#welcome")).toContainText("نور");
  await expect(page).toHaveTitle(/.+/);
  await noHorizontalOverflow(page);
  // The seal carries the initials; the card inside carries the full-names logo.
  await expect(page.locator(".seal svg")).toHaveCount(1);
  await expect(page.locator(".letter .letter-names svg")).toHaveCount(1);
  // The "open" hint sits above the envelope, where it is read first.
  const hint = await page.locator("#openText").boundingBox();
  const env = await page.locator("#open").boundingBox();
  expect(hint!.y + hint!.height).toBeLessThan(env!.y);

  await page.locator("#open").click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);

  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  // The 3:00 PM start is confirmed in the sheet's Settings, so it is not marked provisional.
  await expect(page.locator("#eventTime")).toHaveText("٣:٠٠ مساءً");
  // Add to calendar is offered after a "yes" only, not in the event details.
  await expect(page.locator(".event-actions [data-calendar]")).toHaveCount(0);
  await expect(page.locator("#replyBy")).toContainText("١٥");
  await page.getByRole("radio", { name: "لن نتمكن من الحضور" }).check();
  await page.getByRole("button", { name: "تأكيد الرد" }).click();
  await expect(page.locator("#confirmation")).toBeVisible();
  await expect(page.locator("#confirmationMessage")).toContainText("هنفتقد");

  await page.reload();
  await page.waitForSelector("body:not(.is-loading)");
  await expect(page.locator("#confirmation")).toBeVisible();
  await expect(page.locator("#confirmationMessage")).toContainText("هنفتقد");
});

test("English guest attends with a word, then edits the reply", async ({ page, request }) => {
  await resetReply(request, "alex");
  await openInvite(page, GUESTS.alex);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("#welcome")).toContainText("Alex");

  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "Joyfully attending" }).check();
  const me = page.locator(".person").first();
  await me.getByLabel("A word starting with J or Y").fill("  Journey ");
  // The guest's own name is a heading, not an editable field; the button shows the headcount.
  await expect(me.getByRole("textbox", { name: "Name" })).toHaveCount(0);
  await expect(me.locator(".person-head")).toContainText("Alex");
  await page.getByRole("button", { name: "Confirm response (1)" }).click();
  await expect(page.locator("#confirmation")).toBeVisible();
  await expect(page.locator("#confirmationNames")).toHaveText("Joining: Alex");
  await expect(page.locator("#confirmationCount")).toHaveText("People joining: 1");

  await page.getByRole("button", { name: "Edit response" }).click();
  await expect(me.getByLabel("A word starting with J or Y")).toHaveValue("Journey");
  await page.getByRole("button", { name: "Add another person" }).click();
  await page.locator(".person").nth(1).getByLabel("Name").fill("Sam");
  await page.getByRole("button", { name: "Confirm response (2)" }).click();
  await expect(page.locator("#confirmationNames")).toHaveText("Joining: Alex, Sam");
  await expect(page.locator("#confirmationCount")).toHaveText("People joining: 2");
});

test("language switch keeps what the guest typed", async ({ page, request }) => {
  await resetReply(request, "sara");
  await openInvite(page, GUESTS.sara);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "يسعدنا الحضور" }).check();
  await page.locator(".person").first().getByLabel("كلمة تبدأ بحرف «ج» أو «ي»").fill("ياسمين");
  // The tagline closes the story (not the footer); each name word is set apart for its colour.
  const tagline = page.locator(".last-chapter .tagline");
  await expect(tagline).toHaveText(/معه يهونُ الجهاد،\s*ومعها يكتملُ اليُسر\./);
  await expect(tagline.locator(".tg-jihad")).toHaveText("الجهاد");
  await expect(page.locator(".closing")).not.toContainText("يهونُ");
  await page.locator("#language").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(tagline).toHaveText(/With him, the struggle softens\.\s*With her, tranquility becomes full\./);
  await expect(tagline.locator(".tg-yusr")).toHaveText("tranquility");
  // A word typed on the Arabic page stays valid after switching to English.
  await expect(page.locator(".person").first().getByLabel("A word starting with J or Y")).toHaveValue("ياسمين");
  await expect(page.locator(".person").first().locator(".word-feedback")).toHaveText("Lovely word! We can't wait to see it at the celebration.");
  await expect(page.getByRole("radio", { name: "Joyfully attending" })).toBeChecked();
});

test("a guest can reply for others without attending, and blank names are caught", async ({ page, request }) => {
  await resetReply(request, "omar");
  await openInvite(page, GUESTS.omar);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "يسعدنا الحضور" }).check();

  // Not attending and nobody added: can't confirm a "yes".
  await page.getByRole("switch").uncheck();
  await page.getByRole("button", { name: "تأكيد الرد" }).click();
  await expect(page.locator("#formError")).toBeVisible();

  await page.getByRole("button", { name: "إضافة شخص آخر" }).click();
  await page.getByRole("button", { name: "تأكيد الرد" }).click();
  const added = page.locator(".person").nth(1);
  await expect(added.locator(".field-error")).toBeVisible();

  await added.getByLabel("الاسم").fill("ليلى");
  await page.getByRole("button", { name: "تأكيد الرد" }).click();
  await expect(page.locator("#confirmation")).toBeVisible();
  await expect(page.locator("#confirmationCount")).toContainText("١");
});

test("unknown and malformed links show the invalid-link screen and reveal nothing", async ({ page }) => {
  for (const token of ["doesNotExist0000000000", "short"]) {
    await page.goto(`/invite/#${token}`);
    await expect(page.locator("#invalid")).toBeVisible();
    await expect(page.locator("#rsvpForm")).toBeHidden();
    await expect(page.locator("#welcome")).not.toContainText(/نور|Alex|سارة|عمر/);
  }
});

test("works at 320px and with reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openInvite(page, GUESTS.nour);
  await noHorizontalOverflow(page);
  for (const y of [0.25, 0.5, 0.75, 1]) {
    await page.evaluate((f) => window.scrollTo(0, document.documentElement.scrollHeight * f), y);
    await page.waitForTimeout(100);
    await noHorizontalOverflow(page);
  }
  // With reduced motion the monogram reveal is shown in its finished state.
  await page.locator("#invitation").scrollIntoViewIfNeeded();
  await expect(page.locator("#yInk")).not.toHaveAttribute("opacity", "0");
  await expect(page.locator(".tagline-line").last()).toHaveCSS("opacity", "1");
  expect(errors).toEqual([]);
  await context.close();
});

test("the surprise word is checked as the guest types, and a bad one can't be sent", async ({ page, request }) => {
  await resetReply(request, "nour");
  await openInvite(page, GUESTS.nour);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "يسعدنا الحضور" }).check();
  await expect(page.locator(".surprise h3")).toHaveText("حرفين، وحكاية واحدة");
  await expect(page.locator(".surprise")).toContainText("اختار كلمة واحدة تبدأ بحرف «ج» أو «ي»... وسيب الباقي علينا!");
  await expect(page.locator(".surprise")).toContainText("إجابتك ليها دور في مفاجأة مستنياك يوم خطوبتنا!");
  const me = page.locator(".person").first();
  const word = me.getByLabel("كلمة تبدأ بحرف «ج» أو «ي»");
  const feedback = me.locator(".word-feedback");
  await expect(word).toHaveAttribute("placeholder", "مثلاً: جزيرة، ياسمين، جرس، يمامة");
  await expect(word).toHaveAttribute("dir", "rtl");
  // One text field, nothing else to pick, and no message before typing.
  await expect(me.locator("select, input[type=radio], input[type=checkbox]:not([role=switch])")).toHaveCount(0);
  await expect(feedback).toBeHidden();

  for (const [typed, message] of [
    ["بيت", "الكلمة لازم تبدأ بحرف «ج» أو «ي»."],
    ["جرس يمامة", "اختار كلمة واحدة بس."],
    ["ج3", "اكتب الكلمة بالعربي من فضلك."],
    ["جرس", "كلمة جميلة! مستنيين نشوفها يوم الحفلة."],
  ]) {
    await word.fill(typed);
    await expect(feedback).toHaveText(message);
  }
  await expect(word).not.toHaveAttribute("aria-invalid");

  // A bad word blocks the reply, and the field gets the focus.
  await word.fill("بيت");
  await page.getByRole("button", { name: /تأكيد الرد/ }).click();
  await expect(page.locator("#confirmation")).toBeHidden();
  await expect(word).toBeFocused();
  await expect(word).toHaveAttribute("aria-invalid", "true");

  // Each person has their own word; a good one is saved and kept when editing.
  await word.fill("جَزيرة");
  await page.getByRole("button", { name: "إضافة شخص آخر" }).click();
  const other = page.locator(".person").nth(1);
  await other.getByLabel("الاسم").fill("ليلى");
  await other.getByLabel("كلمة تبدأ بحرف «ج» أو «ي»").fill("يمامة");
  await page.getByRole("button", { name: /تأكيد الرد/ }).click();
  await expect(page.locator("#confirmation")).toBeVisible();
  await page.getByRole("button", { name: "تعديل الرد" }).click();
  await expect(word).toHaveValue("جَزيرة");
  await expect(other.getByLabel("كلمة تبدأ بحرف «ج» أو «ي»")).toHaveValue("يمامة");
  await expect(feedback).toBeHidden();
});

test("English guests choose a word starting with J or Y", async ({ page, request }) => {
  await resetReply(request, "alex");
  await openInvite(page, GUESTS.alex);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.getByRole("radio", { name: "Joyfully attending" }).check();
  await expect(page.locator(".surprise h3")).toHaveText("Two letters, one story");
  await expect(page.locator(".surprise")).toContainText("Choose one word that starts with J or Y… and leave the rest to us!");
  await expect(page.locator(".surprise")).toContainText("Your answer plays a part in a surprise waiting for you on our engagement day!");
  const word = page.locator(".person").first().getByLabel("A word starting with J or Y");
  const feedback = page.locator(".person").first().locator(".word-feedback");
  await expect(word).toHaveAttribute("placeholder", "e.g. Journey, Jasmine, Yellow, Yacht");
  await expect(feedback).toBeHidden();
  for (const [typed, message] of [
    ["book", "The word must start with J or Y."],
    ["Journey Home", "Please choose just one word."],
    ["J4", "Please use letters only."],
    ["yacht", "Lovely word! We can't wait to see it at the celebration."],
  ]) {
    await word.fill(typed);
    await expect(feedback).toHaveText(message);
  }
  await page.getByRole("button", { name: /Confirm response/ }).click();
  await expect(page.locator("#confirmation")).toBeVisible();
  await page.getByRole("button", { name: "Edit response" }).click();
  await expect(word).toHaveValue("yacht");
});
