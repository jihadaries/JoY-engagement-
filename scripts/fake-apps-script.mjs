// A small stand-in for Google Apps Script, just enough to run apps-script/Code.gs in Node:
// for the unit tests and the browser tests' local "Google Sheet". Formatting calls are accepted
// and ignored; values, formulas, tabs, locks and the cache behave like the real thing.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const MAX_ROWS = 1000;

class Range {
  constructor(sheet, row, col, rows = 1, cols = 1) {
    Object.assign(this, { sheet, row, col, rows, cols });
  }
  #each(fn) {
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) fn(this.row + r, this.col + c, r, c);
  }
  getValues() {
    this.sheet.book.calls.reads++;
    const out = Array.from({ length: this.rows }, () => Array(this.cols).fill(""));
    this.#each((R, C, r, c) => (out[r][c] = this.sheet.cell(R, C).v));
    return out;
  }
  getDisplayValues() {
    return this.getValues().map((row) => row.map((v) => String(v)));
  }
  getFormulas() {
    this.sheet.book.calls.reads++;
    const out = Array.from({ length: this.rows }, () => Array(this.cols).fill(""));
    this.#each((R, C, r, c) => (out[r][c] = this.sheet.cell(R, C).f ?? ""));
    return out;
  }
  getValue() {
    return this.getValues()[0][0];
  }
  #wrote() {
    this.sheet.book.calls.writes++;
    this.sheet.book.calls.cells += this.rows * this.cols;
  }
  setValues(values) {
    this.#wrote();
    if (values.length !== this.rows || values.some((r) => r.length !== this.cols)) throw new Error(`setValues: expected ${this.rows}x${this.cols}`);
    this.#each((R, C, r, c) => this.sheet.write(R, C, values[r][c]));
    return this;
  }
  setValue(value) {
    this.#wrote();
    this.#each((R, C) => this.sheet.write(R, C, value));
    return this;
  }
  clearContent() {
    this.#wrote();
    this.#each((R, C) => this.sheet.write(R, C, ""));
    return this;
  }
  getRow() {
    return this.row;
  }
  getColumn() {
    return this.col;
  }
  getNumRows() {
    return this.rows;
  }
  getNumColumns() {
    return this.cols;
  }
  getSheet() {
    return this.sheet;
  }
  getLastRow() {
    return this.row + this.rows - 1;
  }
  protect() {
    const p = { setDescription: () => p, setWarningOnly: () => p, getDescription: () => "", remove() {} };
    return p;
  }
  insertCheckboxes() {
    return this;
  }
}
// Formatting: accepted and ignored, chainable like the real API.
for (const m of ["setFontWeight", "setNote", "setBackground", "setDataValidation", "setWrap"]) Range.prototype[m] = function () {
  return this;
};
// Number formats are kept, so tests can check how a cell will display.
Range.prototype.setNumberFormat = function (format) {
  this.sheet.book.calls.writes++;
  for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) this.sheet.formats.set(`${this.row + r},${this.col + c}`, format);
  return this;
};
Range.prototype.setNumberFormats = function (formats) {
  this.sheet.book.calls.writes++;
  for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) this.sheet.formats.set(`${this.row + r},${this.col + c}`, formats[r][c]);
  return this;
};
Range.prototype.getNumberFormat = function () {
  return this.sheet.formats.get(`${this.row},${this.col}`) ?? "General";
};

class Sheet {
  constructor(book, name) {
    Object.assign(this, { book, name, grid: new Map(), formats: new Map() });
  }
  key(r, c) {
    return `${r},${c}`;
  }
  cell(r, c) {
    return this.grid.get(this.key(r, c)) ?? { v: "" };
  }
  /** As Sheets does: a leading apostrophe means text; a leading = is a formula. */
  write(r, c, value) {
    if (value === "" || value === null || value === undefined) return this.grid.delete(this.key(r, c));
    if (typeof value === "string" && value.startsWith("'")) return this.grid.set(this.key(r, c), { v: value.slice(1) });
    if (typeof value === "string" && value.startsWith("=")) {
      const label = value.match(/^=HYPERLINK\(".*","(.*)"\)$/s)?.[1];
      return this.grid.set(this.key(r, c), { v: label ?? "#ERROR!", f: value });
    }
    this.grid.set(this.key(r, c), { v: value });
  }
  getName() {
    return this.name;
  }
  setName(name) {
    this.name = name;
    return this;
  }
  getLastRow() {
    let n = 0;
    for (const k of this.grid.keys()) n = Math.max(n, Number(k.split(",")[0]));
    return n;
  }
  getLastColumn() {
    let n = 0;
    for (const k of this.grid.keys()) n = Math.max(n, Number(k.split(",")[1]));
    return n;
  }
  getMaxRows() {
    return MAX_ROWS;
  }
  getRange(row, col, rows = 1, cols = 1) {
    if (row < 1 || col < 1 || rows < 1 || cols < 1) throw new Error("The coordinates of the range are outside the dimensions of the sheet.");
    return new Range(this, row, col, rows, cols);
  }
  appendRow(values) {
    this.book.calls.writes++;
    const row = this.getLastRow() + 1;
    values.forEach((v, i) => this.write(row, i + 1, v));
    return this;
  }
  getProtections() {
    return [];
  }
  /** Test helper: the tab as rows of values. */
  table() {
    return this.getLastRow() ? this.getRange(1, 1, this.getLastRow(), Math.max(1, this.getLastColumn())).getValues() : [];
  }
}
for (const m of ["setFrozenRows", "setColumnWidth", "hideColumns"]) Sheet.prototype[m] = function () {
  return this;
};

/** A Cairo-time formatter for the patterns the script uses. */
function formatDate(date, tz, pattern) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return pattern.replace("yyyy", parts.year).replace("MM", parts.month).replace("dd", parts.day).replace("HH", parts.hour).replace("mm", parts.minute);
}

export function createFakeAppsScript() {
  const sheets = [];
  const alerts = [];
  const cache = new Map();
  let active = null;
  let selection = [];
  let answer = "OK";
  const ui = {
    Button: { OK: "OK", CANCEL: "CANCEL" },
    ButtonSet: { OK_CANCEL: "OK_CANCEL" },
    alert(...args) {
      alerts.push(args.length === 1 ? args[0] : `${args[0]}: ${args[1]}`);
      return args.length > 1 ? answer : "OK";
    },
    createMenu() {
      const menu = { addItem: () => menu, addSeparator: () => menu, addToUi: () => undefined };
      return menu;
    },
  };
  const book = {
    getSheetByName: (name) => sheets.find((s) => s.name === name) ?? null,
    insertSheet(name, index) {
      const s = new Sheet(book, name ?? `Sheet${sheets.length + 1}`);
      if (index === undefined) sheets.push(s);
      else sheets.splice(index, 0, s);
      return s;
    },
    getSheets: () => [...sheets],
    getActiveSheet: () => active ?? sheets[0],
    getActiveRangeList: () => ({ getRanges: () => selection }),
    getSpreadsheetTimeZone: () => "Africa/Cairo",
    toast: (msg) => alerts.push(msg),
    /** Test helper: trips to the sheet, as the real Sheets would count them, and cells written. */
    calls: { reads: 0, writes: 0, cells: 0 },
  };
  book.insertSheet("Sheet1"); // a new spreadsheet has one empty tab

  const dataValidation = () => {
    const v = { requireValueInList: () => v, setAllowInvalid: () => v, build: () => ({}) };
    return v;
  };
  const globals = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => book,
      getUi: () => ui,
      newDataValidation: dataValidation,
      ProtectionType: { RANGE: "RANGE" },
      flush() {},
    },
    ContentService: {
      MimeType: { JSON: "JSON" },
      createTextOutput(content) {
        const out = { getContent: () => content, setMimeType: () => out };
        return out;
      },
    },
    HtmlService: {
      createHtmlOutput(content) {
        const out = { title: "", meta: {}, getContent: () => content, setTitle: (t) => ((out.title = t), out), addMetaTag: (n, v) => ((out.meta[n] = v), out) };
        return out;
      },
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    CacheService: {
      getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }),
    },
    Utilities: { getUuid: () => randomUUID(), formatDate },
    Session: { getScriptTimeZone: () => "Africa/Cairo" },
    console: { log() {}, warn() {}, error: (...a) => logs.push(a.join(" ")) },
  };
  const logs = [];
  return {
    globals,
    book,
    alerts,
    logs,
    cache,
    /** Test helpers: what the person has selected, and how they answer a confirmation. */
    select(sheet, rows) {
      active = sheet;
      selection = rows.map((r) => sheet.getRange(r, 1, 1, sheet.getLastColumn()));
    },
    answerWith(button) {
      answer = button;
    },
  };
}

/** Load Code.gs into a fresh context with the fakes, and return its top-level functions. */
export function loadSheetScript(fake, path = new URL("../apps-script/Code.gs", import.meta.url)) {
  const code = readFileSync(path, "utf8");
  const context = vm.createContext({ ...fake.globals });
  vm.runInContext(code, context, { filename: "Code.gs" });
  const names = ["doGet", "doPost", "onOpen", "onEdit", "createLinks", "newLinkForSelection", "refreshLists", "setUpSheet", "markSent"];
  const fns = Object.fromEntries(names.map((n) => [n, context[n]]));
  /** Call the web app as the guest page does, and get the parsed JSON back. */
  /** A person's edit, as the Sheets app reports it: write the values, then call onEdit with the range. */
  fns.edit = (sheet, row, col, values) => {
    const rows = Array.isArray(values) ? values : [[values]];
    const range = sheet.getRange(row, col, rows.length, rows[0].length);
    range.setValues(rows);
    context.onEdit({ range, value: rows.length === 1 && rows[0].length === 1 ? rows[0][0] : undefined, source: fake.book });
  };
  /** Open the web app's own address with these query parameters. */
  fns.get = (parameter = {}) => context.doGet({ parameter });
  fns.post = (body) => JSON.parse(context.doPost({ postData: { contents: typeof body === "string" ? body : JSON.stringify(body), type: "text/plain" } }).getContent());
  return fns;
}
