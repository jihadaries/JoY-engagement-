// Google Apps Script layer: reads and writes the couple's Google Sheet, answers the guest page
// (deployed as a web app) and adds the "Invitation" menu. The logic itself is in core.ts.
// Built into apps-script/Code.gs by `npm run build:sheet`; paste that file into the sheet's
// Extensions > Apps Script editor (see guides/SETUP.md).
import {
  ATTENDING_HEADERS,
  AUTO_KEYS,
  DERIVED_KEYS,
  GUEST_COLUMNS,
  GUEST_KEYS,
  SETTINGS,
  WORDS_HEADERS,
  applySubmission,
  attendingRows,
  autoValues,
  duplicateChecks,
  findByToken,
  findColumns,
  includedBy,
  inclusions,
  inviteResponse,
  isWellFormedToken,
  logRow,
  nextGuestIds,
  parseGuests,
  parseSettings,
  releaseFromOthers,
  safeText,
  summaryRows,
  toResponse,
  tokenFromHex,
  wordRows,
  type ApiResponse,
  type Cell,
  type Columns,
  type Guest,
  type Settings,
} from "./core";
import { SEND_PAGE_LABEL, sameKey, sendKeyFrom, sendPageHtml, sendPageUrl, sendRows } from "./send-page";

/** The web app's address (live.config.json), for the Send page's link in the Settings tab. */
declare const __SHEET_API__: string;

type Sheet = GoogleAppsScript.Spreadsheet.Sheet;

const TZ = "Africa/Cairo";
const TAB = { guests: "Guests", attending: "Attending", words: "Words", summary: "Summary", settings: "Settings", log: "Log" } as const;
const LOG_HEADERS = ["When (Cairo time)", "Guest", "What", "Reply"];
const FILL_COLOR = "#e3ece0";
const AUTO_COLOR = "#ececec";
const PROTECTED = "Filled in by the invitation";
/** Replies one link may send in 10 minutes. Far above any real use; it only stops a runaway loop. */
const REPLIES_PER_10_MIN = 20;

const book = () => SpreadsheetApp.getActiveSpreadsheet();
const cairo = (iso: string) => Utilities.formatDate(new Date(iso), TZ, "yyyy-MM-dd HH:mm");

class SetupProblem extends Error {}

interface Table {
  sheet: Sheet;
  columns: Columns;
  rows: Cell[][];
  guests: Guest[];
}

function guestTable(): Table {
  const sheet = book().getSheetByName(TAB.guests);
  if (!sheet) throw new SetupProblem(`There is no "${TAB.guests}" tab. Use Invitation > Set up the sheet.`);
  const lastRow = Math.max(sheet.getLastRow(), 1);
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues() as Cell[][];
  const found = findColumns(values[0]);
  if (!found.ok) throw new SetupProblem(`The "${TAB.guests}" tab is missing these columns: ${found.missing.join(", ")}. Use Invitation > Set up the sheet.`);
  const rows = values.slice(1);
  return { sheet, columns: found.columns, rows, guests: parseGuests(rows, found.columns) };
}

function readSettings(): Settings {
  const sheet = book().getSheetByName(TAB.settings);
  if (!sheet || sheet.getLastRow() < 1) return parseSettings([]);
  const tz = book().getSpreadsheetTimeZone();
  const rows = (sheet.getRange(1, 1, sheet.getLastRow(), 2).getValues() as Cell[][]).map(([label, value]) =>
    // A date or time someone typed into a cell arrives as a Date: turn it back into text.
    value instanceof Date ? [label, Utilities.formatDate(value, tz, value.getFullYear() < 1900 ? "HH:mm" : "yyyy-MM-dd")] : [label, value],
  );
  return parseSettings(rows);
}

/**
 * Bring the automatic columns, the Attending and Words tabs and the Summary up to date with the
 * guests as they are now.
 *
 * Each trip to the sheet costs time while a guest waits on "Sending…", so the automatic columns
 * are compared with what the sheet already shows and only the cells that differ are written
 * (usually one guest's row), in as few ranges as possible. The WhatsApp column holds formulas,
 * so it is compared by formula: rewriting 100+ of them on every reply was the slowest part.
 */
function refresh(table: Table, settings: Settings) {
  const { sheet, columns, rows, guests } = table;
  if (rows.length) {
    const byRow = new Map(guests.map((g) => [g.row, g]));
    const checks = duplicateChecks(guests);
    const values = rows.map((_, i) => {
      const g = byRow.get(i + 2);
      return g ? autoValues(g, settings.address, checks, cairo, includedBy(g, guests)) : null;
    });
    const formulas = sheet.getRange(2, columns.whatsapp + 1, rows.length, 1).getFormulas();
    const tz = book().getSpreadsheetTimeZone();
    const want = (key: (typeof DERIVED_KEYS)[number], i: number) => (values[i] ? values[i]![key] : "");
    const have = (key: (typeof DERIVED_KEYS)[number], i: number) => (key === "whatsapp" ? formulas[i][0] : rows[i][columns[key]]);
    // For each column: the first and last row that differ.
    const spans = DERIVED_KEYS.map((key) => {
      let first = -1;
      let last = -1;
      for (let i = 0; i < rows.length; i++) {
        if (sameCell(have(key, i), want(key, i), tz)) continue;
        if (first < 0) first = i;
        last = i;
      }
      return { key, col: columns[key], first, last };
    })
      .filter((s) => s.first >= 0)
      .sort((a, b) => a.col - b.col);
    // Columns side by side are written together, over the rows any of them needs.
    for (let i = 0; i < spans.length; ) {
      let j = i;
      while (j + 1 < spans.length && spans[j + 1].col === spans[j].col + 1) j++;
      const run = spans.slice(i, j + 1);
      const first = Math.min(...run.map((s) => s.first));
      const last = Math.max(...run.map((s) => s.last));
      const block: (string | number)[][] = [];
      for (let r = first; r <= last; r++) block.push(run.map((s) => want(s.key, r)));
      sheet.getRange(first + 2, run[0].col + 1, block.length, run.length).setValues(block);
      i = j + 1;
    }
  }
  writeList(TAB.attending, ATTENDING_HEADERS, attendingRows(guests, cairo));
  writeList(TAB.words, WORDS_HEADERS, wordRows(guests, cairo));
  writeSummary(guests);
}

/** Whether a cell already shows a value. A time Sheets turned into a date is compared as the text it was written as. */
function sameCell(current: Cell, value: string | number, tz: string): boolean {
  if (current instanceof Date) return typeof value === "string" && Utilities.formatDate(current, tz, "yyyy-MM-dd HH:mm") === value;
  return String(current ?? "") === String(value);
}

function writeSummary(guests: Guest[]) {
  const summary = summaryRows(guests, cairo(new Date().toISOString()));
  const sheet = tab(TAB.summary);
  // Formats first: a cell that once held the "Updated" time keeps a date format Sheets gave it,
  // which shows a count as a date (67 as 1900-03-08). Counts are whole numbers; the time is text.
  sheet.getRange(1, 2, summary.length, 1).setNumberFormats(summary.map((_, i) => [i === summary.length - 1 ? "@" : "0"]));
  sheet.getRange(1, 1, summary.length, 2).setValues(summary);
}

/** Replace a list tab's header and rows, in one write: blanks clear whatever was below or beside them. */
function writeList(name: string, headers: string[], rows: string[][]) {
  const sheet = tab(name);
  const height = Math.max(rows.length + 1, sheet.getLastRow());
  const width = Math.max(headers.length, sheet.getLastColumn());
  const fit = (r: string[]) => (r.length < width ? [...r, ...new Array<string>(width - r.length).fill("")] : r);
  const block = [fit(headers), ...rows.map(fit)];
  while (block.length < height) block.push(new Array<string>(width).fill(""));
  sheet.getRange(1, 1, height, width).setValues(block);
}

function tab(name: string): Sheet {
  return book().getSheetByName(name) ?? book().insertSheet(name);
}

/** Random hex digits from Apps Script's secure UUIDs, without each one's version and variant digits. */
const uuidHex = (u: string) => {
  const h = u.replace(/-/g, "");
  return h.slice(0, 12) + h.slice(13, 16) + h.slice(17);
};

function newToken(taken: Set<string>): string {
  for (;;) {
    const hex = uuidHex(Utilities.getUuid()) + uuidHex(Utilities.getUuid()); // 60 random digits, 33 used
    const token = tokenFromHex(hex);
    if (!taken.has(token)) return token;
  }
}

function writeToken(table: Table, row: number, token: string) {
  // The apostrophe keeps the code as text, even one that starts with "-".
  table.sheet.getRange(row, table.columns.token + 1).setValue(`'${token}`);
}

// ---- The guest page's requests (the web app) ----

function json(r: ApiResponse) {
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

/** The web app's own page: the Send page at its secret address, and nothing for anyone else. */
export function doGet(e: GoogleAppsScript.Events.DoGet) {
  const key = e?.parameter?.send;
  if (typeof key === "string" && key) {
    try {
      const stored = readSendKey();
      if (stored && sameKey(key, stored)) return sendPage(stored);
    } catch (err) {
      console.error(err instanceof SetupProblem ? err.message : `Send page failed: ${(err as Error)?.name ?? "error"}`);
    }
  }
  return ContentService.createTextOutput("This address answers the invitation pages.");
}

// ---- The Send page (for the couple only) ----

/** The Send page's secret code, from the "Send page" row of the Settings tab. */
function readSendKey(): string | null {
  const sheet = book().getSheetByName(TAB.settings);
  if (!sheet || sheet.getLastRow() < 1) return null;
  const row = (sheet.getRange(1, 1, sheet.getLastRow(), 2).getValues() as Cell[][]).find((r) => String(r[0] ?? "").trim().toLowerCase() === SEND_PAGE_LABEL.toLowerCase());
  return row ? sendKeyFrom(row[1]) : null;
}

/**
 * Make sure the Settings tab has the Send page's address. An empty or broken cell gets a new
 * secret code, so clearing the cell replaces the address (the old one stops working).
 */
function ensureSendPage() {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(__SHEET_API__)) return;
  const sheet = tab(TAB.settings);
  const last = sheet.getLastRow();
  const rows = last ? (sheet.getRange(1, 1, last, 2).getValues() as Cell[][]) : [];
  const at = rows.findIndex((r) => String(r[0] ?? "").trim().toLowerCase() === SEND_PAGE_LABEL.toLowerCase());
  const key = at >= 0 ? sendKeyFrom(rows[at][1]) : null;
  const url = sendPageUrl(__SHEET_API__, key ?? newToken(new Set()));
  if (at >= 0 && rows[at][1] === url) return;
  const row = at >= 0 ? at + 1 : last + 1;
  if (at < 0) sheet.getRange(row, 1).setValue(SEND_PAGE_LABEL).setFontWeight("bold");
  sheet.getRange(row, 2).setValue(url);
}

/** Add the Sent column at the end of the Guests tab, if it isn't there yet. */
function ensureSentColumn(table: Table) {
  if (table.columns.sent >= 0) return;
  const col = table.sheet.getLastColumn() + 1;
  table.sheet.getRange(1, col).setValue(GUEST_COLUMNS.sent.header).setFontWeight("bold").setNote(GUEST_COLUMNS.sent.note).setBackground(FILL_COLOR);
  table.columns.sent = col - 1;
}

function sendPage(key: string) {
  const table = guestTable();
  const settings = readSettings();
  const included = new Set(inclusions(table.guests).keys());
  const html = sendPageHtml(sendRows(table.guests, settings.address, included, cairo), key, table.columns.sent >= 0);
  return HtmlService.createHtmlOutput(html).setTitle("Send invitations").addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/** Called by the Send page: mark a guest as sent (with the Cairo time), or not sent. */
export function markSent(req: { key?: unknown; id?: unknown; sent?: unknown }) {
  try {
    if (!req || !sameKey(req.key, readSendKey())) return { ok: false, error: "This Send page address has been replaced. Open the new one from the Settings tab." };
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return { ok: false, error: "The sheet is busy. Please try again in a moment." };
    try {
      const table = guestTable();
      if (table.columns.sent < 0) return { ok: false, error: 'There is no "Sent" column yet: edit any cell in the Guests tab, and it appears.' };
      const guest = table.guests.find((g) => g.id === req.id && g.token);
      if (!guest) return { ok: false, error: "That guest is no longer in the sheet. Pull down to reload the page." };
      const when = req.sent === true ? cairo(new Date().toISOString()) : "";
      // The apostrophe keeps it as text, as the page wrote it, rather than a date Sheets reformats.
      table.sheet.getRange(guest.row, table.columns.sent + 1).setValue(when ? `'${when}` : "");
      guest.sent = when || null;
      writeSummary(table.guests);
      return { ok: true, sent: guest.sent };
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error(err instanceof SetupProblem ? err.message : `Sent mark failed: ${(err as Error)?.name ?? "error"}`);
    return { ok: false, error: "Couldn't save the Sent mark. Please try again." };
  }
}

export function doPost(e: GoogleAppsScript.Events.DoPost) {
  try {
    const raw = e?.postData?.contents ?? "";
    if (raw.length > 64 * 1024) return json({ ok: false, error: "invalid" });
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ ok: false, error: "invalid" });
    }
    if (!body || typeof body !== "object" || !isWellFormedToken(body.token)) return json({ ok: false, error: "not_found" });
    if (body.action === "invite") return json(invite(body.token));
    if (body.action === "rsvp") return json(rsvp(body.token, body));
    return json({ ok: false, error: "invalid" });
  } catch (err) {
    // No guest data in the log: only what went wrong.
    console.error(err instanceof SetupProblem ? err.message : `Request failed: ${(err as Error)?.name ?? "error"}`);
    return json({ ok: false, error: "server" });
  }
}

function invite(token: string): ApiResponse {
  const { guests } = guestTable();
  const guest = findByToken(guests, token);
  if (!guest) return { ok: false, error: "not_found" };
  return { ok: true, data: inviteResponse(guest, readSettings(), guests) };
}

function rsvp(token: string, body: Record<string, unknown>): ApiResponse {
  const cache = CacheService.getScriptCache();
  const key = `rsvp:${token}`;
  const count = Number(cache.get(key) ?? "0");
  if (count >= REPLIES_PER_10_MIN) return { ok: false, error: "rate_limited" };
  cache.put(key, String(count + 1), 600);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: "rate_limited" };
  try {
    const table = guestTable();
    const guest = findByToken(table.guests, token);
    if (!guest) return { ok: false, error: "not_found" };
    const firstReply = !guest.reply;
    const now = new Date().toISOString();
    const outcome = applySubmission(guest, body, now, table.guests);
    if (outcome.kind === "saved" && outcome.changed) {
      table.sheet.getRange(guest.row, table.columns.reply + 1).setValue(JSON.stringify(outcome.reply));
      guest.reply = outcome.reply;
      // Their own answer wins: take them out of any relative's reply that included them.
      const released = releaseFromOthers(guest, table.guests, now);
      for (const r of released) {
        table.sheet.getRange(r.guest.row, table.columns.reply + 1).setValue(JSON.stringify(r.reply));
        r.guest.reply = r.reply;
      }
      // The reply is saved. The lists are a convenience: if they can't be rebuilt, say so in the log.
      try {
        refresh(table, readSettings());
        tab(TAB.log).appendRow(logRow(guest, outcome.reply, cairo(outcome.reply.updatedAt), firstReply));
        for (const r of released) tab(TAB.log).appendRow([cairo(now), safeText(r.guest.name), "Changed reply", safeText(`${guest.name} replied themselves`)]);
      } catch (err) {
        console.warn(`Saved a reply but couldn't refresh the lists: ${(err as Error)?.message ?? "error"}`);
      }
    }
    return toResponse(outcome);
  } finally {
    lock.releaseLock();
  }
}

// ---- The Invitation menu ----

export function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Invitation")
    .addItem("Create links for new guests", "createLinks")
    .addItem("New link for selected guests", "newLinkForSelection")
    .addItem("Refresh lists", "refreshLists")
    .addSeparator()
    .addItem("Set up the sheet", "setUpSheet")
    .addToUi();
}

function tell(message: string) {
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch {
    console.log(message); // run from the script editor, where there is no sheet window
  }
}

function withLock(work: () => void) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return tell("The invitation is busy saving a reply. Please try again in a moment.");
  try {
    work();
  } catch (err) {
    tell(err instanceof SetupProblem ? err.message : `Something went wrong: ${(err as Error)?.message ?? err}`);
  } finally {
    lock.releaseLock();
  }
}

/** Give each named guest without an ID one, and each without a link a new one. Returns how many links were made. */
function addMissingLinks(table: Table): number {
  const taken = new Set(table.guests.map((g) => g.token).filter((t): t is string => !!t));
  // Each named guest gets a guest ID once, with their first link (or now, if they had one before IDs).
  const unnumbered = table.guests.filter((g) => !g.id);
  nextGuestIds(table.guests, unnumbered.length).forEach((id, i) => {
    unnumbered[i].id = id;
    table.sheet.getRange(unnumbered[i].row, table.columns.id + 1).setValue(id);
  });
  let made = 0;
  for (const g of table.guests) {
    if (g.token) continue;
    g.token = newToken(taken);
    taken.add(g.token);
    writeToken(table, g.row, g.token);
    made++;
  }
  return made;
}

/** New links for these guests: their old links stop working, their replies are kept. */
function replaceLinks(table: Table, chosen: Guest[]) {
  const taken = new Set(table.guests.map((g) => g.token).filter((t): t is string => !!t));
  for (const g of chosen) {
    g.token = newToken(taken);
    taken.add(g.token);
    writeToken(table, g.row, g.token);
  }
}

export function createLinks() {
  withLock(() => {
    const table = guestTable();
    const settings = readSettings();
    const made = addMissingLinks(table);
    refresh(table, settings);
    const problems = settings.problems.length ? `\n\nPlease check the Settings tab:\n${settings.problems.join("\n")}` : "";
    tell((made ? `Created ${made} new ${made === 1 ? "link" : "links"}. Use the WhatsApp column to send them.` : "Every guest already has a link.") + problems);
  });
}

/** Replace the links of the selected guests, after asking. */
export function newLinkForSelection() {
  withLock(() => {
    const ss = book();
    if (ss.getActiveSheet().getName() !== TAB.guests) return tell(`Select the guests' rows in the "${TAB.guests}" tab first.`);
    const rows = new Set<number>();
    for (const r of ss.getActiveRangeList()?.getRanges() ?? []) for (let i = r.getRow(); i <= r.getLastRow(); i++) if (i > 1) rows.add(i);
    const table = guestTable();
    const chosen = table.guests.filter((g) => rows.has(g.row) && g.token);
    if (!chosen.length) return tell("Select one or more guests who already have a link.");
    const ui = SpreadsheetApp.getUi();
    const names = chosen.map((g) => g.name).join(", ");
    if (ui.alert("New links", `New links for: ${names}.\n\nTheir current links will stop working. Their replies are kept.`, ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
    replaceLinks(table, chosen);
    refresh(table, readSettings());
    tell(`Done. Send ${chosen.length === 1 ? "the new link" : "the new links"} with the WhatsApp column.`);
  });
}

/**
 * Runs on every edit made by a person, including from the Sheets app on a phone, where the
 * Invitation menu doesn't appear. Typing a guest creates their link and ID; ticking "New link"
 * replaces the link; any change to the guests or the settings refreshes the lists. Shows nothing:
 * phones can't show dialogs. If the invitation is busy, the next edit or reply catches up.
 */
export function onEdit(e: GoogleAppsScript.Events.SheetsOnEdit) {
  const edited = e?.range;
  if (!edited) return;
  const tabName = edited.getSheet().getName();
  if (tabName !== TAB.guests && tabName !== TAB.settings) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const table = guestTable();
    // Added here as well as by "Set up the sheet", which only runs on a computer.
    ensureSentColumn(table);
    ensureSendPage();
    if (tabName === TAB.guests && table.columns.newLink >= 0) {
      const col = table.columns.newLink + 1;
      const first = edited.getRow();
      const last = first + edited.getNumRows() - 1;
      if (edited.getColumn() <= col && col <= edited.getColumn() + edited.getNumColumns() - 1 && last > 1) {
        const top = Math.max(first, 2);
        const boxes = table.sheet.getRange(top, col, last - top + 1, 1);
        const ticked = new Set((boxes.getValues() as Cell[][]).flatMap((r, i) => (r[0] === true ? [top + i] : [])));
        if (ticked.size) {
          replaceLinks(table, table.guests.filter((g) => ticked.has(g.row) && g.token));
          for (const row of ticked) table.sheet.getRange(row, col).setValue(false);
        }
      }
    }
    addMissingLinks(table);
    refresh(table, readSettings());
  } catch (err) {
    console.warn(err instanceof SetupProblem ? err.message : `Edit not processed: ${(err as Error)?.name ?? "error"}`);
  } finally {
    lock.releaseLock();
  }
}

export function refreshLists() {
  withLock(() => {
    const settings = readSettings();
    refresh(guestTable(), settings);
    if (settings.problems.length) tell(`Lists refreshed. Please check the Settings tab:\n${settings.problems.join("\n")}`);
    else book().toast("Lists refreshed.", "Invitation");
  });
}

/** Create any missing tabs, columns and settings. Never deletes or overwrites what is there. */
export function setUpSheet() {
  withLock(() => {
    const ss = book();
    let guests = ss.getSheetByName(TAB.guests);
    if (!guests) {
      // A brand-new spreadsheet has one empty tab: use it for the guests.
      const first = ss.getSheets()[0];
      guests = ss.getSheets().length === 1 && first.getLastRow() === 0 ? first.setName(TAB.guests) : ss.insertSheet(TAB.guests, 0);
    }
    setUpGuests(guests);
    setUpSettings(tab(TAB.settings));
    ensureSendPage();
    for (const [name, headers] of [
      [TAB.attending, ATTENDING_HEADERS],
      [TAB.words, WORDS_HEADERS],
    ] as const) {
      const list = tab(name);
      list.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
      list.setFrozenRows(1);
    }
    tab(TAB.summary).setColumnWidth(1, 180);
    const log = tab(TAB.log);
    log.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS]).setFontWeight("bold");
    log.setFrozenRows(1);
    refresh(guestTable(), readSettings());
    tell(`The sheet is ready.\n\nNext: type your guests' names in the "${TAB.guests}" tab, then use Invitation > Create links for new guests.`);
  });
}

function setUpGuests(sheet: Sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = (sheet.getRange(1, 1, 1, lastCol).getValues()[0] as Cell[]).map((h) => String(h ?? "").trim().toLowerCase());
  const empty = headers.every((h) => !h);
  let next = empty ? 1 : lastCol + 1;
  for (const key of GUEST_KEYS) {
    if (headers.includes(GUEST_COLUMNS[key].header.toLowerCase())) continue;
    sheet.getRange(1, next++).setValue(GUEST_COLUMNS[key].header);
  }
  const found = findColumns(sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] as Cell[]);
  if (!found.ok) throw new SetupProblem(`Couldn't add the columns: ${found.missing.join(", ")}.`);
  const cols = found.columns;
  const max = sheet.getMaxRows();
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, sheet.getLastColumn()).setFontWeight("bold");
  for (const key of GUEST_KEYS) {
    const c = GUEST_COLUMNS[key];
    sheet.getRange(1, cols[key] + 1).setNote(c.note).setBackground(c.fill ? FILL_COLOR : AUTO_COLOR);
  }
  // Phone numbers stay as typed (a leading 0 or + isn't dropped).
  sheet.getRange(2, cols.phone + 1, max - 1, 1).setNumberFormat("@");
  const list = (values: string[]) => SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(true).build();
  sheet.getRange(2, cols.language + 1, max - 1, 1).setDataValidation(list(["Arabic", "English"]));
  sheet.getRange(2, cols.side + 1, max - 1, 1).setDataValidation(list(["Jihad", "Yasser", "Both"]));
  // The "New link" column is a column of checkboxes.
  sheet.getRange(2, cols.newLink + 1, max - 1, 1).insertCheckboxes();
  sheet.setColumnWidth(cols.name + 1, 180);
  sheet.setColumnWidth(cols.link + 1, 260);
  sheet.setColumnWidth(cols.who + 1, 220);
  sheet.hideColumns(cols.token + 1);
  sheet.hideColumns(cols.reply + 1);
  // Typing in an automatic column shows a warning (it would be overwritten anyway).
  for (const p of sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE)) if (p.getDescription() === PROTECTED) p.remove();
  for (const key of AUTO_KEYS) sheet.getRange(1, cols[key] + 1, max, 1).protect().setDescription(PROTECTED).setWarningOnly(true);
}

function setUpSettings(sheet: Sheet) {
  const existing = sheet.getLastRow() ? (sheet.getRange(1, 1, sheet.getLastRow(), 1).getValues() as Cell[][]).map((r) => String(r[0] ?? "").trim().toLowerCase()) : [];
  for (const s of Object.values(SETTINGS)) {
    if (existing.includes(s.label.toLowerCase())) continue;
    const row = sheet.getLastRow() + 1;
    sheet.getRange(row, 1).setValue(s.label).setFontWeight("bold");
    const cell = sheet.getRange(row, 2);
    if (typeof s.initial === "boolean") cell.insertCheckboxes().setValue(s.initial);
    else cell.setNumberFormat("@").setValue(s.initial);
  }
  sheet.setColumnWidth(1, 160);
  sheet.setColumnWidth(2, 380);
}
