// Runs the real apps-script/Code.gs against a stand-in Google Sheet (scripts/fake-apps-script.mjs).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { createFakeAppsScript, loadSheetScript } from "../../scripts/fake-apps-script.mjs";

type Fake = ReturnType<typeof createFakeAppsScript>;
let fake: Fake;
let gs: ReturnType<typeof loadSheetScript>;

const guestsTab = () => fake.book.getSheetByName("Guests")!;
const header = () => guestsTab().table()[0] as string[];
const col = (name: string) => header().indexOf(name) + 1;
const cell = (row: number, name: string) => guestsTab().getRange(row, col(name)).getValue();
const tokenOf = (row: number) => cell(row, "Link code") as string;

function addGuest(row: number, name: string, language = "", phone = "") {
  guestsTab().getRange(row, col("Name")).setValue(name);
  if (language) guestsTab().getRange(row, col("Language")).setValue(language);
  if (phone) guestsTab().getRange(row, col("Phone")).setValue(phone);
}

const yes = (token: string, attendees: object[], over: object = {}) => ({
  action: "rsvp",
  token,
  requestId: `req-${Math.random().toString(36).slice(2, 12)}`,
  expectedVersion: 0,
  attendance: "yes",
  attendees,
  ...over,
});

beforeEach(() => {
  fake = createFakeAppsScript();
  gs = loadSheetScript(fake);
  gs.setUpSheet();
  addGuest(2, "نور", "Arabic", "010 1234 5678");
  addGuest(3, "Alex", "English");
  addGuest(4, "سارة");
  addGuest(5, "عمر");
  gs.createLinks();
});

describe("setting up", () => {
  it("is up to date with the source", () => {
    const out = join(mkdtempSync(join(tmpdir(), "sheet-")), "Code.gs");
    execFileSync("node", ["scripts/build-sheet-script.mjs"], { env: { ...process.env, SHEET_OUT: out }, stdio: "pipe" });
    expect(readFileSync(out, "utf8"), "apps-script/Code.gs is stale: run npm run build:sheet").toBe(readFileSync("apps-script/Code.gs", "utf8"));
  });

  it("creates the tabs, the columns and the settings", () => {
    expect(fake.book.getSheets().map((s) => s.getName())).toEqual(["Guests", "Settings", "Attending", "Words", "Summary", "Log"]);
    expect(header().slice(0, 3)).toEqual(["Name", "Language", "Phone"]);
    const settings = fake.book.getSheetByName("Settings")!.table();
    expect(settings).toContainEqual(["Reply by", "2027-01-15"]);
    expect(settings).toContainEqual(["Time is final", true]);
  });

  it("gives every guest an ID with their link, and never changes it", () => {
    expect([2, 3, 4, 5].map((r) => cell(r, "Guest ID"))).toEqual(["G001", "G002", "G003", "G004"]);
    addGuest(6, "ليلى");
    gs.createLinks();
    expect(cell(6, "Guest ID")).toBe("G005");
    fake.select(guestsTab(), [2]);
    gs.newLinkForSelection();
    expect(cell(2, "Guest ID")).toBe("G001");
  });

  it("upgrades a sheet set up before guest IDs and the single word", () => {
    // As the first version of the script left it: two word columns, no Guest ID or Words.
    guestsTab().getRange(1, col("Guest ID")).setValue("Words for Yasser");
    guestsTab().getRange(1, col("Words")).setValue("Words for Jihad");
    for (const r of [2, 3, 4, 5]) guestsTab().getRange(r, col("Words for Yasser")).setValue("");
    expect(gs.post({ action: "invite", token: tokenOf(2) })).toEqual({ ok: false, error: "server" });
    gs.setUpSheet();
    expect(header()).toContain("Guest ID");
    expect(header()).toContain("Words");
    gs.createLinks();
    expect(cell(2, "Guest ID")).toBe("G001");
    expect(gs.post({ action: "invite", token: tokenOf(2) }).ok).toBe(true);
  });

  it("running it again changes nothing that is there", () => {
    const before = guestsTab().table();
    gs.setUpSheet();
    expect(guestsTab().table()).toEqual(before);
  });

  it("creates a link and a WhatsApp button for each guest", () => {
    const token = tokenOf(2);
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(new Set([2, 3, 4, 5].map(tokenOf)).size).toBe(4);
    expect(cell(2, "Link")).toBe(`https://jihadaries.github.io/JoY-engagement-invitation/#${token}`);
    const formula = guestsTab().getRange(2, col("WhatsApp")).getFormulas()[0][0];
    expect(formula).toContain("https://wa.me/201012345678?text=");
    expect(decodeURIComponent(formula)).toContain("حبّينا نشارككم فرحة خطوبتنا");
    expect(decodeURIComponent(formula)).toContain(`${cell(2, "Link")}\n`);
    expect(cell(2, "Status")).toBe("Waiting");
    expect(fake.alerts.at(-1)).toContain("Created 4 new links");
    gs.createLinks();
    expect(fake.alerts.at(-1)).toContain("already has a link");
    expect(tokenOf(2)).toBe(token);
  });
});

describe("the guest page's requests", () => {
  it("a link sees only its own invitation", () => {
    const res = gs.post({ action: "invite", token: tokenOf(4) });
    expect(res.ok).toBe(true);
    expect(res.data.invitation).toEqual({ displayName: "سارة", language: "ar" });
    expect(res.data.rsvp).toBeNull();
    expect(res.data.event).toMatchObject({ startTime: "15:00", timeIsFinal: true, venueAr: "قاعة ماجيك، دار ضباط المهندسين بحلوان", rsvpDeadline: "2027-01-15" });
    expect(res.data.household).toEqual([]);
    const text = JSON.stringify(res);
    for (const other of ["نور", "Alex", "عمر", tokenOf(2), "phone", "notes"]) expect(text).not.toContain(other);
  });

  it("unknown, malformed and garbled requests reveal nothing", () => {
    expect(gs.post({ action: "invite", token: "doesNotExist0000000000" })).toEqual({ ok: false, error: "not_found" });
    expect(gs.post({ action: "invite", token: "short" })).toEqual({ ok: false, error: "not_found" });
    expect(gs.post("not json")).toEqual({ ok: false, error: "invalid" });
    expect(gs.post({ action: "delete", token: tokenOf(2) })).toEqual({ ok: false, error: "invalid" });
    expect(gs.doGet().getContent()).not.toContain("نور");
  });

  it("saves a reply into the sheet, the Attending and Words tabs, the Summary and the Log", () => {
    const res = gs.post(yes(tokenOf(3), [{ attending: true, word: " جزيرة " }, { name: "Sam", word: "يمامة" }]));
    expect(res.ok).toBe(true);
    expect(res.data.rsvp).toMatchObject({ attendance: "yes", version: 1 });
    expect(res.data.rsvp.requestId).toBeUndefined();
    expect(cell(3, "Status")).toBe("Attending");
    expect(cell(3, "People coming")).toBe(2);
    expect(cell(3, "Who's coming")).toBe("Alex, Sam");
    expect(cell(3, "Words")).toBe("Alex: جزيرة · Sam: يمامة");
    const attending = fake.book.getSheetByName("Attending")!.table();
    expect(attending.slice(1).map((r: unknown[]) => r.slice(0, 4))).toEqual([
      ["G002", "Alex", "Alex", "Yes"],
      ["G002-2", "Sam", "Alex", "No"],
    ]);
    // The Words tab is the export: Guest ID, name, household, word, RSVP status, when.
    const words = fake.book.getSheetByName("Words")!.table();
    expect(words[0]).toEqual(["Guest ID", "Guest name", "Household", "Submitted word", "RSVP status", "Submitted at"]);
    expect(words.slice(1).map((r: unknown[]) => r.slice(0, 5))).toEqual([
      ["G002", "Alex", "", "جزيرة", "Attending"],
      ["G002-2", "Sam", "", "يمامة", "Attending"],
    ]);
    expect(fake.book.getSheetByName("Summary")!.table()).toContainEqual(["People coming", 2]);
    // Counts show as numbers, never as dates (a cell that once held the time keeps its format).
    const summaryTab = fake.book.getSheetByName("Summary")!;
    const rows = summaryTab.table().length;
    for (let r = 1; r < rows; r++) expect(summaryTab.getRange(r, 2).getNumberFormat()).toBe("0");
    expect(summaryTab.getRange(rows, 2).getNumberFormat()).toBe("@");
    expect(fake.book.getSheetByName("Log")!.table().at(-1)!.slice(1)).toEqual(["Alex", "Replied", "Attending, 2 people"]);
    // Reopening the link shows the saved reply.
    expect(gs.post({ action: "invite", token: tokenOf(3) }).data.rsvp.attendees[1].name).toBe("Sam");
  });

  it("keeps what guests type as plain text, never a formula", () => {
    expect(gs.post(yes(tokenOf(3), [{ attending: true, word: "=IMPORTXML(1)" }])).error).toBe("invalid");
    gs.post(yes(tokenOf(3), [{ attending: true }, { name: "=HYPERLINK(\"x\")" }]));
    const range = guestsTab().getRange(3, col("Who's coming"));
    expect(range.getFormulas()[0][0]).toBe("");
    expect(range.getValue()).toBe('Alex, =HYPERLINK("x")');
    const attending = fake.book.getSheetByName("Attending")!;
    expect(attending.getRange(3, 2).getValue()).toBe('=HYPERLINK("x")');
    expect(attending.getRange(3, 2).getFormulas()[0][0]).toBe("");
  });

  it("retries are idempotent, stale edits conflict, and checks run on the server", () => {
    const body = yes(tokenOf(2), [{ attending: true }]);
    const first = gs.post(body);
    expect(gs.post(body).data.rsvp.version).toBe(first.data.rsvp.version);
    const stale = gs.post({ ...body, requestId: "req-stale-0001" });
    expect(stale).toMatchObject({ ok: false, error: "conflict", data: { rsvp: { version: 1 } } });
    const nobody = gs.post(yes(tokenOf(4), [{ attending: false }]));
    expect(nobody).toMatchObject({ ok: false, error: "invalid", data: { detail: { formError: "nobody_attending" } } });
    const blank = gs.post(yes(tokenOf(4), [{ attending: true }, { name: " " }]));
    expect(blank.data.detail.fieldErrors).toEqual({ "1.name": "name_required" });
    const declined = gs.post({ ...body, requestId: "req-decline-01", expectedVersion: 1, attendance: "no", attendees: [] });
    expect(declined.data.rsvp).toMatchObject({ attendance: "no", version: 2, attendees: [] });
    expect(cell(2, "Status")).toBe("Declined");
    expect(fake.book.getSheetByName("Log")!.table().at(-1)![2]).toBe("Changed reply");
  });

  it("flags a person added by a relative who also has their own link", () => {
    gs.post(yes(tokenOf(5), [{ attending: true }, { name: "ساره" }]));
    expect(cell(5, "Check")).toBe("ساره also has their own link (row 4)");
  });

  it("limits how often one link can send replies", () => {
    const results = Array.from({ length: 21 }, (_, i) => gs.post(yes(tokenOf(2), [{ attending: true }], { expectedVersion: i })));
    expect(results.slice(0, 20).every((r: { ok: boolean }) => r.ok)).toBe(true);
    expect(results[20]).toEqual({ ok: false, error: "rate_limited" });
  });
});

describe("households", () => {
  // سارة (G003, row 4) and عمر (G004, row 5) share a household; نور (row 2) has one of her own.
  const setHousehold = (row: number, value: string) => guestsTab().getRange(row, col("Household")).setValue(value);
  const invite = (row: number) => gs.post({ action: "invite", token: tokenOf(row) }).data;
  const tab = (name: string) => fake.book.getSheetByName(name)!.table();
  beforeEach(() => {
    setHousehold(4, "بيت سارة وعمر");
    setHousehold(5, " بيت سارة وعمر");
    setHousehold(2, "بيت نور");
  });

  it("shows a guest only the names in their own household, never the label or anyone else", () => {
    const sara = invite(4);
    expect(sara.household).toEqual([{ id: "G004", name: "عمر", state: "open" }]);
    expect(sara.includedBy).toBeNull();
    const text = JSON.stringify(sara);
    for (const other of ["نور", "Alex", "بيت", tokenOf(5), "phone", "notes"]) expect(text).not.toContain(other);
    // A household of one, or none, has no list.
    expect(invite(2).household).toEqual([]);
    expect(invite(3).household).toEqual([]);
  });

  it("including a relative counts them once, by their own Guest ID, and their link says so", () => {
    // The name comes from the sheet, whatever the page sends.
    const res = gs.post(yes(tokenOf(4), [{ attending: true }, { guestId: "G004", name: "x", word: "يمامة" }]));
    expect(res.ok).toBe(true);
    expect(res.data.rsvp.attendees[1]).toMatchObject({ name: "عمر", guestId: "G004", word: "يمامة" });
    expect(res.data.household).toEqual([{ id: "G004", name: "عمر", state: "open" }]);
    expect(cell(4, "Who's coming")).toBe("سارة, عمر");
    expect(cell(5, "Status")).toBe("With سارة");
    // Picked from the list, so no "may be counted twice" note.
    expect(cell(4, "Check")).toBe("");
    expect(tab("Attending").slice(1).map((r: unknown[]) => r.slice(0, 3))).toEqual([
      ["G003", "سارة", "سارة"],
      ["G004", "عمر", "سارة"],
    ]);
    expect(tab("Summary")).toContainEqual(["People coming", 2]);
    // نور and Alex are still waiting; عمر is not.
    expect(tab("Summary")).toContainEqual(["Waiting for a reply", 2]);
    const omar = invite(5);
    expect(omar.includedBy).toBe("سارة");
    expect(omar.rsvp).toBeNull();
    expect(omar.household).toEqual([{ id: "G003", name: "سارة", state: "replied" }]);
  });

  it("a guest's own answer wins and takes them out of the relative's reply", () => {
    gs.post(yes(tokenOf(4), [{ attending: true }, { guestId: "G004" }]));
    const own = gs.post({ ...yes(tokenOf(5), []), attendance: "no" });
    expect(own.ok).toBe(true);
    expect(cell(5, "Status")).toBe("Declined");
    expect(cell(4, "Who's coming")).toBe("سارة");
    expect(cell(4, "People coming")).toBe(1);
    const sara = invite(4);
    expect(sara.rsvp.version).toBe(2);
    expect(sara.rsvp.attendees.map((a: { name: string }) => a.name)).toEqual(["سارة"]);
    expect(sara.household).toEqual([{ id: "G004", name: "عمر", state: "replied" }]);
    expect(invite(5).includedBy).toBeNull();
    expect(tab("Attending").slice(1).map((r: unknown[]) => r[0])).toEqual(["G003"]);
    expect(tab("Log").at(-1)!.slice(1)).toEqual(["سارة", "Changed reply", "عمر replied themselves"]);
    // A page opened before عمر replied can't put him back: he is left out quietly.
    const again = gs.post(yes(tokenOf(4), [{ attending: true }, { guestId: "G004" }], { expectedVersion: 2 }));
    expect(again.data.rsvp.attendees).toHaveLength(1);
  });

  it("flags a reply left with nobody coming once the relative replied themselves", () => {
    gs.post(yes(tokenOf(4), [{ attending: false }, { guestId: "G004" }]));
    expect(cell(4, "Check")).toBe("");
    gs.post(yes(tokenOf(5), [{ attending: true }]));
    expect(cell(4, "People coming")).toBe(0);
    expect(cell(4, "Check")).toBe("Nobody in this reply is coming any more");
    expect(tab("Summary")).toContainEqual(["People coming", 1]);
  });

  it("someone already with one relative can't be included by another", () => {
    setHousehold(2, "بيت سارة وعمر");
    gs.post(yes(tokenOf(4), [{ attending: true }, { guestId: "G004" }]));
    expect(invite(2).household).toEqual([
      { id: "G003", name: "سارة", state: "replied" },
      { id: "G004", name: "عمر", state: "with", withName: "سارة" },
    ]);
    const res = gs.post(yes(tokenOf(2), [{ attending: true }, { guestId: "G004" }]));
    expect(res.data.rsvp.attendees).toHaveLength(1);
    expect(tab("Attending").slice(1).filter((r: unknown[]) => r[0] === "G004")).toHaveLength(1);
  });

  it("refuses a Guest ID from outside the household, or the same person twice", () => {
    expect(gs.post(yes(tokenOf(4), [{ attending: true }, { guestId: "G002" }]))).toMatchObject({ ok: false, error: "invalid" });
    expect(gs.post(yes(tokenOf(2), [{ attending: true }, { guestId: "G004" }]))).toMatchObject({ ok: false, error: "invalid" });
    expect(gs.post(yes(tokenOf(4), [{ attending: true }, { guestId: "G004" }, { guestId: "G004" }]))).toMatchObject({ ok: false, error: "invalid" });
    expect(cell(4, "Status")).toBe("Waiting");
  });
});

describe("the Send page", () => {
  const settingsTab = () => fake.book.getSheetByName("Settings")!;
  const sendUrl = () => (settingsTab().table().find((r: unknown[]) => r[0] === "Send page") ?? [])[1] as string;
  const keyOf = (url: string) => url.match(/send=([A-Za-z0-9_-]{22})$/)![1];
  const summary = () => fake.book.getSheetByName("Summary")!.table();

  it("has a secret address in the Settings tab, and a Sent column", () => {
    expect(sendUrl()).toMatch(/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\?send=[A-Za-z0-9_-]{22}$/);
    expect(header()).toContain("Sent");
    // Setting up again keeps the same address.
    const before = sendUrl();
    gs.setUpSheet();
    expect(sendUrl()).toBe(before);
    expect(summary()).toContainEqual(["Invitations sent", 0]);
  });

  it("shows every guest with a WhatsApp button, only at its secret address", () => {
    const page = gs.get({ send: keyOf(sendUrl()) });
    const html = page.getContent() as string;
    expect(page.title).toBe("Send invitations");
    expect(page.meta.viewport).toContain("width=device-width");
    for (const name of ["نور", "Alex", "سارة", "عمر"]) expect(html).toContain(name);
    expect(html).toContain("https://wa.me/201012345678?text=");
    for (const view of ["unsent", "all", "waiting", "replied"]) expect(html).toContain(`data-show="${view}"`);
    for (const wrong of [{}, { send: "x" }, { send: "A".repeat(22) }, { send: keyOf(sendUrl()).slice(1) + "A" }]) {
      const text = gs.get(wrong).getContent() as string;
      expect(text).toBe("This address answers the invitation pages.");
    }
  });

  it("keeps whatever is in the sheet from becoming part of the page's code", () => {
    addGuest(6, "</script><img src=x onerror=alert(1)>");
    gs.createLinks();
    const html = gs.get({ send: keyOf(sendUrl()) }).getContent() as string;
    expect(html).not.toContain("</script><img");
    expect(html).toContain("\\u003c/script>\\u003cimg");
  });

  it("marks a guest as sent, with the time, and can undo it", () => {
    const key = keyOf(sendUrl());
    const res = gs.markSent({ key, id: "G002", sent: true });
    expect(res.ok).toBe(true);
    expect(res.sent).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(cell(3, "Sent")).toBe(res.sent);
    expect(summary()).toContainEqual(["Invitations sent", 1]);
    expect(gs.get({ send: key }).getContent()).toContain(`"sent":"${res.sent}"`);
    expect(gs.markSent({ key, id: "G002", sent: false })).toEqual({ ok: true, sent: null });
    expect(cell(3, "Sent")).toBe("");
    expect(summary()).toContainEqual(["Invitations sent", 0]);
  });

  it("refuses marks without the right code, or for an unknown guest", () => {
    expect(gs.markSent({ key: "A".repeat(22), id: "G002", sent: true }).ok).toBe(false);
    expect(gs.markSent({ id: "G002", sent: true }).ok).toBe(false);
    expect(gs.markSent({ key: keyOf(sendUrl()), id: "G999", sent: true }).ok).toBe(false);
    expect(cell(3, "Sent")).toBe("");
  });

  it("clearing its cell replaces the address, and the old one stops working", () => {
    const old = keyOf(sendUrl());
    const row = settingsTab().table().findIndex((r: unknown[]) => r[0] === "Send page") + 1;
    gs.edit(settingsTab(), row, 2, "");
    const fresh = keyOf(sendUrl());
    expect(fresh).not.toBe(old);
    expect(gs.get({ send: old }).getContent()).toBe("This address answers the invitation pages.");
    expect(gs.markSent({ key: old, id: "G002", sent: true }).ok).toBe(false);
    expect(gs.get({ send: fresh }).getContent()).toContain("Send invitations");
  });

  it("a reply writes only what changed: never the other guests' rows or their WhatsApp formulas", () => {
    gs.refreshLists();
    const whatsapp = () => guestsTab().getRange(2, col("WhatsApp"), 5, 1).getFormulas();
    const before = whatsapp();
    const calls = fake.book.calls;
    calls.reads = calls.writes = calls.cells = 0;
    expect(gs.post(yes(tokenOf(3), [{ attending: true, word: "جزيرة" }])).ok).toBe(true);
    // The reply, one range of Alex's automatic cells, the Attending and Words tabs, the Summary's formats and values, the Log.
    expect(calls.writes).toBeLessThanOrEqual(7);
    expect(whatsapp()).toEqual(before);
    expect(cell(3, "Status")).toBe("Attending");
    // A second refresh with nothing new writes no guest cell at all.
    calls.writes = 0;
    gs.refreshLists();
    expect(calls.writes).toBe(4); // the two lists and the Summary only
  });

  it("puts back an automatic cell someone typed over", () => {
    guestsTab().getRange(2, col("Status")).setValue("oops");
    guestsTab().getRange(2, col("WhatsApp")).setValue("Send");
    gs.refreshLists();
    expect(cell(2, "Status")).toBe("Waiting");
    expect(guestsTab().getRange(2, col("WhatsApp")).getFormulas()[0][0]).toMatch(/^=HYPERLINK\("https:\/\/wa\.me\//);
  });

  it("has a Dashboard tab, with each guest's people coming and reply time", () => {
    expect(gs.post(yes(tokenOf(3), [{ attending: true, word: "جزيرة" }, { name: "Sam", word: "يمامة" }])).ok).toBe(true);
    const html = gs.get({ send: keyOf(sendUrl()) }).getContent() as string;
    expect(html).toContain('data-tab="dash"');
    const rows = JSON.parse(html.match(/var ROWS = (\[.*\]);/)![1]) as { id: string; coming: number; repliedAt: string | null; status: string }[];
    const replied = rows.find((r) => r.id === "G002")!;
    expect(replied).toMatchObject({ status: "attending", coming: 2 });
    expect(replied.repliedAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(rows.find((r) => r.id === "G001")).toMatchObject({ coming: 0, repliedAt: null });
  });

  it("counts a Sent cell the organizer filled in by hand", () => {
    guestsTab().getRange(2, col("Sent")).setValue(new Date());
    guestsTab().getRange(4, col("Sent")).setValue("yes");
    gs.refreshLists();
    expect(summary()).toContainEqual(["Invitations sent", 2]);
  });

  it("a sheet set up before the Send page gets it, and the Sent column, on the next edit", () => {
    guestsTab().getRange(1, col("Sent")).setValue("");
    const row = settingsTab().table().findIndex((r: unknown[]) => r[0] === "Send page") + 1;
    settingsTab().getRange(row, 1).setValue("");
    settingsTab().getRange(row, 2).setValue("");
    expect(gs.get({ send: "A".repeat(22) }).getContent()).toBe("This address answers the invitation pages.");
    gs.edit(guestsTab(), 2, col("Notes"), "family");
    expect(header().at(-1)).toBe("Sent");
    expect(sendUrl()).toMatch(/\?send=[A-Za-z0-9_-]{22}$/);
  });
});

describe("editing from a phone, without the menu", () => {
  it("typing a guest's name gives them a link, an ID and a Send button", () => {
    gs.edit(guestsTab(), 6, col("Name"), "ليلى");
    expect(tokenOf(6)).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(cell(6, "Guest ID")).toBe("G005");
    expect(cell(6, "Status")).toBe("Waiting");
    expect(guestsTab().getRange(6, col("WhatsApp")).getFormulas()[0][0]).toContain("wa.me");
  });

  it("pasting several guests at once links them all", () => {
    gs.edit(guestsTab(), 6, col("Name"), [["ليلى"], ["Sam"], ["كريم"]]);
    expect([6, 7, 8].map((r) => cell(r, "Guest ID"))).toEqual(["G005", "G006", "G007"]);
    expect(new Set([2, 3, 4, 5, 6, 7, 8].map(tokenOf)).size).toBe(7);
  });

  it("ticking New link replaces the link, keeps the reply and clears the tick", () => {
    const old = tokenOf(3);
    gs.post(yes(old, [{ attending: true, word: "Journey" }]));
    gs.edit(guestsTab(), 3, col("New link"), true);
    expect(tokenOf(3)).not.toBe(old);
    expect(cell(3, "New link")).toBe(false);
    expect(cell(3, "Guest ID")).toBe("G002");
    expect(gs.post({ action: "invite", token: old })).toEqual({ ok: false, error: "not_found" });
    expect(gs.post({ action: "invite", token: tokenOf(3) }).data.rsvp.attendees[0].word).toBe("Journey");
    expect(cell(3, "Link")).toContain(tokenOf(3));
  });

  it("other edits leave links alone and keep the lists current", () => {
    const before = [2, 3, 4, 5].map(tokenOf);
    gs.edit(guestsTab(), 4, col("Household"), "بيت سارة");
    gs.edit(guestsTab(), 5, col("Name"), "");
    expect([2, 3, 4].map(tokenOf)).toEqual(before.slice(0, 3));
    expect(cell(5, "Link")).toBe("");
    const addressRow = fake.book.getSheetByName("Settings")!.table().findIndex((r: unknown[]) => r[0] === "Invitation address") + 1;
    gs.edit(fake.book.getSheetByName("Settings")!, addressRow, 2, "https://example.test/invite/");
    expect(cell(2, "Link")).toBe(`https://example.test/invite/#${before[0]}`);
  });

  it("a sheet without the New link column still works until it is set up again", () => {
    guestsTab().getRange(1, col("New link")).setValue("");
    expect(gs.post({ action: "invite", token: tokenOf(2) }).ok).toBe(true);
    gs.edit(guestsTab(), 6, col("Name"), "ليلى");
    expect(cell(6, "Guest ID")).toBe("G005");
    gs.setUpSheet();
    expect(header()).toContain("New link");
  });
});

describe("the organizer menu", () => {
  it("a new link stops the old one and keeps the reply", () => {
    const old = tokenOf(3);
    gs.post(yes(old, [{ attending: true }]));
    fake.select(guestsTab(), [3]);
    gs.newLinkForSelection();
    const fresh = tokenOf(3);
    expect(fresh).not.toBe(old);
    expect(gs.post({ action: "invite", token: old })).toEqual({ ok: false, error: "not_found" });
    expect(gs.post({ action: "invite", token: fresh }).data.rsvp.attendance).toBe("yes");
    expect(cell(3, "Link")).toContain(fresh);
  });

  it("cancelling the confirmation changes nothing", () => {
    const old = tokenOf(3);
    fake.select(guestsTab(), [3]);
    fake.answerWith("CANCEL");
    gs.newLinkForSelection();
    expect(tokenOf(3)).toBe(old);
  });

  it("deleting a guest's name stops their link", () => {
    const token = tokenOf(5);
    guestsTab().getRange(5, col("Name")).setValue("");
    expect(gs.post({ action: "invite", token })).toEqual({ ok: false, error: "not_found" });
    gs.refreshLists();
    expect(cell(5, "Link")).toBe("");
  });

  it("explains a broken setup instead of failing silently", () => {
    guestsTab().getRange(1, col("Link code")).setValue("Code");
    gs.refreshLists();
    expect(fake.alerts.at(-1)).toContain("missing these columns: Link code");
    expect(gs.post({ action: "invite", token: "doesNotExist0000000000" })).toEqual({ ok: false, error: "server" });
    expect(fake.logs.at(-1)).toContain("missing these columns");
  });
});
