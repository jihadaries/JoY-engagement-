// The organizers' private Send page: every guest with a one-tap WhatsApp button and a Sent mark.
// Served by the Sheet's web app at a secret address (the "Send page" row of the Settings tab).
// Pure functions, unit-tested in Node; main.ts serves the page and saves the Sent marks.
import type { HostSide } from "../shared/types";
import { whatsappUrl } from "../shared/whatsapp";
import { linkFor, type Guest } from "./core";

export const SEND_PAGE_LABEL = "Send page";

/** The secret code in the Send page's address, if the cell holds a well-formed one. */
export function sendKeyFrom(value: unknown): string | null {
  const m = typeof value === "string" ? value.match(/[?&]send=([A-Za-z0-9_-]{22})(?:$|&)/) : null;
  return m ? m[1] : null;
}

export const sendPageUrl = (webApp: string, key: string) => `${webApp}?send=${key}`;

/** Same-length comparison that doesn't stop at the first different character. */
export function sameKey(a: unknown, b: string | null): boolean {
  if (typeof a !== "string" || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface SendRow {
  id: string;
  name: string;
  household: string;
  side: HostSide;
  phone: string | null;
  status: "waiting" | "attending" | "declined" | "with";
  sent: string | null;
  whatsapp: string;
}

/** Every guest with a link and an ID, in the sheet's order. */
export function sendRows(guests: Guest[], address: string, includedIds: Set<string>): SendRow[] {
  return guests
    .filter((g) => g.token && g.id)
    .map((g) => ({
      id: g.id!,
      name: g.name,
      household: g.household ?? "",
      side: g.side,
      phone: g.phone,
      status: g.reply ? (g.reply.attendance === "yes" ? "attending" : "declined") : includedIds.has(g.id!) ? "with" : "waiting",
      sent: g.sent,
      whatsapp: whatsappUrl({ displayName: g.name, language: g.language, link: linkFor(address, g.token!), phone: g.phone }),
    }));
}

/** JSON that is safe inside a <script> element. */
const scriptJson = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

/**
 * The page itself. Everything a guest typed or the sheet holds is put in with textContent from
 * JSON, never as HTML. `canMark` is false until the Sent column exists.
 */
export function sendPageHtml(rows: SendRow[], key: string, canMark: boolean): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<base target="_top">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #faf6ed; color: #253f35; font: 17px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Arabic", sans-serif; }
  header { position: sticky; top: 0; z-index: 1; background: #185844; color: #faf6ed; padding: 14px 16px 12px; }
  h1 { margin: 0; font-size: 20px; font-weight: 600; }
  #progress { margin: 2px 0 10px; font-size: 15px; opacity: .9; }
  .filters { display: flex; flex-wrap: wrap; gap: 6px; }
  .filters button { min-height: 36px; padding: 4px 12px; border: 1px solid #faf6ed; border-radius: 999px; background: transparent; color: #faf6ed; font: inherit; font-size: 15px; }
  .filters button[aria-pressed="true"] { background: #faf6ed; color: #185844; }
  #search { width: 100%; margin-top: 10px; min-height: 40px; padding: 6px 12px; border: 0; border-radius: 8px; font: inherit; }
  main { padding: 8px 12px 40px; }
  .guest { display: flex; align-items: center; gap: 12px; padding: 12px; margin: 8px 0; background: #fffcf7; border: 1px solid #d8d9ca; border-radius: 10px; }
  .guest.is-sent { background: #eef0e4; }
  .who { flex: 1; min-width: 0; }
  .name { font-weight: 600; }
  .meta { font-size: 14px; color: #5b6b5f; }
  .status { display: inline-block; margin-top: 2px; padding: 0 8px; border-radius: 999px; font-size: 13px; background: #ececec; }
  .status.attending { background: #d7eadb; color: #185844; }
  .status.declined { background: #f1e3d8; color: #7a4a2a; }
  .sent { font-size: 14px; color: #185844; margin-top: 2px; }
  .sent button { border: 0; background: none; color: #5b6b5f; text-decoration: underline; font: inherit; padding: 4px 6px; }
  .send { flex: none; display: inline-flex; align-items: center; justify-content: center; min-width: 84px; min-height: 48px; padding: 0 16px; border-radius: 10px; background: #1fa855; color: #fff; font-weight: 600; text-decoration: none; }
  .is-sent .send { background: transparent; color: #185844; border: 1px solid #78947f; }
  .empty, .note { text-align: center; color: #5b6b5f; padding: 24px 8px; }
  .note { padding: 8px; font-size: 14px; }
  .error { color: #9b2c2c; }
</style>
</head>
<body>
<header>
  <h1>Send invitations</h1>
  <p id="progress"></p>
  <div class="filters" role="group" aria-label="Show">
    <button type="button" data-show="unsent" aria-pressed="true">Not sent</button>
    <button type="button" data-show="all" aria-pressed="false">All</button>
    <button type="button" data-show="waiting" aria-pressed="false">No reply yet</button>
    <button type="button" data-show="replied" aria-pressed="false">Replied</button>
  </div>
  <div class="filters" role="group" aria-label="Side" style="margin-top:6px">
    <button type="button" data-side="" aria-pressed="true">Everyone</button>
    <button type="button" data-side="jihad" aria-pressed="false">Jihad</button>
    <button type="button" data-side="yasser" aria-pressed="false">Yasser</button>
    <button type="button" data-side="both" aria-pressed="false">Both</button>
  </div>
  <input id="search" type="search" placeholder="Search names or households" autocomplete="off" aria-label="Search">
</header>
<main>
  ${canMark ? "" : '<p class="note">To keep track of who you sent to, add a "Sent" column: edit any cell in the Guests tab, and it appears.</p>'}
  <div id="list"></div>
</main>
<script>
var KEY = ${scriptJson(key)};
var CAN_MARK = ${canMark ? "true" : "false"};
var ROWS = ${scriptJson(rows)};
var STATUS = { waiting: "No reply yet", attending: "Attending", declined: "Declined", "with": "With a relative" };
var show = "unsent", side = "", query = "";
var visible = null;

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function now() {
  var d = new Date();
  return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
}
var LABELS = { unsent: "Not sent", all: "All", waiting: "No reply yet", replied: "Replied" };
function count(view) {
  var saved = show;
  show = view;
  var n = ROWS.filter(function (r) { return matches(r, true); }).length;
  show = saved;
  return n;
}
function progress() {
  var sent = ROWS.filter(function (r) { return r.sent; }).length;
  var replied = count("replied");
  document.getElementById("progress").textContent = sent + " of " + ROWS.length + " sent · " + replied + " replied";
  // Each view's button shows how many it holds, for the side chosen (not the search).
  document.querySelectorAll("[data-show]").forEach(function (b) {
    var view = b.getAttribute("data-show");
    b.textContent = LABELS[view] + " " + count(view);
  });
}
function matches(r, ignoreSearch) {
  if (show === "unsent" && r.sent) return false;
  if (show === "waiting" && r.status !== "waiting") return false;
  if (show === "replied" && r.status !== "attending" && r.status !== "declined") return false;
  if (side && r.side !== side) return false;
  if (!ignoreSearch && query && (r.name + " " + r.household).toLowerCase().indexOf(query) < 0) return false;
  return true;
}
function mark(r, sent) {
  var before = r.sent;
  r.sent = sent ? "today " + now() : null;
  draw();
  if (!CAN_MARK) return;
  google.script.run
    .withSuccessHandler(function (res) {
      if (!res || !res.ok) { r.sent = before; draw(res && res.error); return; }
      r.sent = res.sent;
      draw();
    })
    .withFailureHandler(function () { r.sent = before; draw("Couldn't save the Sent mark. Check your connection and try again."); })
    .markSent({ key: KEY, id: r.id, sent: sent });
}
function card(r) {
  var row = el("div", "guest" + (r.sent ? " is-sent" : ""));
  // Each card reads in its guest's direction: an Arabic name puts the card right to left.
  var who = el("div", "who");
  who.dir = "auto";
  who.appendChild(el("div", "name", r.name));
  var m = el("div", "meta");
  if (r.household) {
    var hh = el("bdi", "", r.household);
    m.appendChild(hh);
    m.appendChild(document.createTextNode(" · "));
  }
  var phone = el("bdi", "", r.phone ? "+" + r.phone : "No phone: you choose the chat");
  phone.dir = "ltr";
  m.appendChild(phone);
  who.appendChild(m);
  who.appendChild(el("span", "status " + r.status, STATUS[r.status]));
  if (r.sent) {
    var s = el("div", "sent", "Sent " + r.sent + " ");
    var undo = el("button", "", "Undo");
    undo.type = "button";
    undo.addEventListener("click", function () { mark(r, false); });
    s.appendChild(undo);
    who.appendChild(s);
  }
  var send = el("a", "send", r.sent ? "Again" : "Send");
  send.href = r.whatsapp;
  send.target = "_blank";
  send.rel = "noopener";
  send.setAttribute("aria-label", (r.sent ? "Send again to " : "Send to ") + r.name);
  send.addEventListener("click", function () { if (!r.sent) mark(r, true); });
  row.appendChild(who);
  row.appendChild(send);
  return row;
}
// The list only changes when a filter does: a guest just sent to stays in view, marked.
function draw(error) {
  progress();
  var list = document.getElementById("list");
  list.textContent = "";
  if (error) list.appendChild(el("p", "note error", error));
  if (!visible) visible = ROWS.filter(matches);
  if (!visible.length) list.appendChild(el("p", "empty", ROWS.length ? "Nobody here." : "No guests with a link yet."));
  visible.forEach(function (r) { list.appendChild(card(r)); });
}
function refilter() { visible = null; draw(); }
document.querySelectorAll("[data-show]").forEach(function (b) {
  b.addEventListener("click", function () {
    show = b.getAttribute("data-show");
    document.querySelectorAll("[data-show]").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    refilter();
  });
});
document.querySelectorAll("[data-side]").forEach(function (b) {
  b.addEventListener("click", function () {
    side = b.getAttribute("data-side");
    document.querySelectorAll("[data-side]").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    refilter();
  });
});
document.getElementById("search").addEventListener("input", function (e) { query = e.target.value.trim().toLowerCase(); refilter(); });
draw();
</script>
</body>
</html>`;
}
