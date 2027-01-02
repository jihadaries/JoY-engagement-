// The organizers' private Send page: every guest with a one-tap WhatsApp button and a Sent mark,
// and a Dashboard tab with the numbers at a glance.
// Served by the Sheet's web app at a secret address (the "Send page" row of the Settings tab).
// Pure functions, unit-tested in Node; main.ts serves the page and saves the Sent marks.
import type { HostSide } from "../shared/types";
import { headcount } from "../shared/rsvp";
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
  /** People coming in the guest's own reply (0 without one, or when declined). */
  coming: number;
  /** When they last answered, as the sheet shows it ("2027-01-01 14:48", Cairo time). */
  repliedAt: string | null;
}

/** Every guest with a link and an ID, in the sheet's order. */
export function sendRows(
  guests: Guest[],
  address: string,
  includedIds: Set<string>,
  format: (iso: string) => string = (iso) => iso.slice(0, 16).replace("T", " "),
): SendRow[] {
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
      coming: headcount(g.reply),
      repliedAt: g.reply?.updatedAt ? format(g.reply.updatedAt) : null,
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
  .tabs { display: flex; gap: 6px; margin: 10px 0 10px; }
  .tabs button { flex: 1; min-height: 40px; border: 1px solid #faf6ed; border-radius: 8px; background: transparent; color: #faf6ed; font: inherit; font-weight: 600; }
  .tabs button[aria-pressed="true"] { background: #faf6ed; color: #185844; }
  .panel { background: #fffcf7; border: 1px solid #d8d9ca; border-radius: 10px; padding: 14px; margin: 10px 0; }
  .panel h2 { margin: 0 0 10px; font-size: 16px; font-weight: 600; }
  .hero { text-align: center; }
  .hero .num { font-size: 56px; font-weight: 700; line-height: 1.05; color: #185844; }
  .hero .label { font-size: 18px; font-weight: 600; }
  .caption { font-size: 14px; color: #5b6b5f; }
  .bar { display: flex; gap: 2px; height: 24px; border-radius: 4px; overflow: hidden; }
  .seg { min-width: 6px; cursor: pointer; }
  .legend { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 6px; }
  .legend li { display: flex; align-items: center; gap: 8px; font-size: 15px; }
  .swatch { width: 12px; height: 12px; border-radius: 3px; flex: none; }
  .lval { margin-left: auto; font-weight: 600; font-variant-numeric: tabular-nums; }
  .row { display: flex; align-items: baseline; }
  .meter { height: 8px; background: #e7e4d8; border-radius: 4px; overflow: hidden; margin-top: 8px; }
  .meter div { height: 100%; background: #185844; border-radius: 4px; }
  .chart svg { display: block; width: 100%; }
  .chart text { font-size: 12px; fill: #5b6b5f; font-variant-numeric: tabular-nums; }
  .chart .grid { stroke: #e7e4d8; stroke-width: 1; }
  .chart .base { stroke: #c2bfb2; stroke-width: 1; }
  .chart .col { fill: #11845a; }
  .chart .hit { fill: transparent; cursor: pointer; }
  .chart .hit:hover + .col, .chart .hit:focus + .col { fill: #0b5e40; }
  .chart .value { fill: #253f35; font-weight: 600; }
  .seg:focus-visible { outline: 2px solid #185844; outline-offset: 1px; }
  .chart .hit { outline: none; }
  details { margin-top: 10px; font-size: 14px; }
  summary { cursor: pointer; color: #185844; padding: 4px 0; }
  table.nums { width: 100%; margin-top: 6px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  table.nums th, table.nums td { padding: 6px 4px; text-align: right; border-bottom: 1px solid #e7e4d8; }
  table.nums th:first-child, table.nums td:first-child { text-align: left; }
  table.nums th { font-weight: 600; color: #5b6b5f; font-size: 13px; }
  .latest { list-style: none; margin: 0; padding: 0; }
  .latest li { padding: 8px 0; border-bottom: 1px solid #e7e4d8; }
  .latest li:last-child { border-bottom: 0; }
  .tip { position: fixed; z-index: 5; max-width: 260px; padding: 6px 10px; border-radius: 8px; background: #253f35; color: #faf6ed; font-size: 14px; pointer-events: none; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
</style>
</head>
<body>
<header>
  <h1>Send invitations</h1>
  <p id="progress"></p>
  <div class="tabs" role="group" aria-label="View">
    <button type="button" data-tab="send" aria-pressed="true">Send</button>
    <button type="button" data-tab="dash" aria-pressed="false">Dashboard</button>
  </div>
  <div id="sendControls">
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
  </div>
</header>
<main>
  <div id="sendView">
  ${canMark ? "" : '<p class="note">To keep track of who you sent to, add a "Sent" column: edit any cell in the Guests tab, and it appears.</p>'}
  <div id="list"></div>
  </div>
  <div id="dash" hidden></div>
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

// ---- Dashboard ----
var tab = "send";
var PARTS = [
  ["attending", "Attending", "#11845a"],
  ["with", "With a relative", "#62c391"],
  ["declined", "Declined", "#cc5f2a"],
  ["waiting", "No reply yet", "#d8d3c4"]
];
var SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs) {
  var n = document.createElementNS(SVG, tag);
  for (var k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}
function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
function dayNum(iso) { var p = iso.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000; }
function isoOf(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
function dayName(iso, weekday) {
  var o = { timeZone: "UTC", day: "numeric", month: "short" };
  if (weekday) o.weekday = "short";
  return new Date(dayNum(iso) * 86400000).toLocaleDateString("en-GB", o);
}
function cairoToday() {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  catch (e) { return new Date().toISOString().slice(0, 10); }
}
// Hover, focus or tap shows a mark's numbers.
var tipEl = null;
function showTip(target, text) {
  if (!tipEl) { tipEl = el("div", "tip"); tipEl.setAttribute("role", "status"); document.body.appendChild(tipEl); }
  tipEl.textContent = text;
  tipEl.hidden = false;
  var r = target.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  var x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
  var y = r.top - h - 8;
  if (y < 8) y = r.bottom + 8;
  tipEl.style.left = x + "px";
  tipEl.style.top = y + "px";
}
function hideTip() { if (tipEl) tipEl.hidden = true; }
function tippable(node, text) {
  node.setAttribute("tabindex", "0");
  node.setAttribute("aria-label", text);
  node.addEventListener("mouseenter", function () { showTip(node, text); });
  node.addEventListener("mouseleave", hideTip);
  node.addEventListener("focus", function () { showTip(node, text); });
  node.addEventListener("blur", hideTip);
  node.addEventListener("click", function (e) { e.stopPropagation(); showTip(node, text); });
}
document.addEventListener("click", hideTip);
window.addEventListener("scroll", hideTip, true);

function panel(title) {
  var p = el("section", "panel");
  if (title) p.appendChild(el("h2", "", title));
  return p;
}
function niceStep(max) {
  if (max <= 5) return 1;
  var raw = max / 4, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}
// Replies per day: one column a day, rounded at the top, anchored to the baseline.
function columns(host, days) {
  var W = Math.max(260, host.clientWidth), H = 170, top = 18, bottom = 22, left = 26, right = 2;
  var max = 0;
  days.forEach(function (d) { if (d.replies > max) max = d.replies; });
  var step = niceStep(max), yMax = Math.max(step, Math.ceil(max / step) * step);
  var plotH = H - top - bottom, band = (W - left - right) / days.length;
  var barW = Math.max(3, Math.min(28, band - 4));
  var y = function (v) { return top + plotH - (v / yMax) * plotH; };
  var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": "Replies per day" });
  for (var v = step; v <= yMax; v += step) {
    s.appendChild(svg("line", { "class": "grid", x1: left, x2: W - right, y1: y(v), y2: y(v) }));
    var t = svg("text", { x: left - 6, y: y(v) + 4, "text-anchor": "end" });
    t.textContent = String(v);
    s.appendChild(t);
  }
  var peak = -1;
  days.forEach(function (d, i) { if (d.replies === max && max > 0) peak = i; });
  var every = band >= 22 ? 1 : band >= 11 ? 2 : band >= 7 ? 3 : 7;
  days.forEach(function (d, i) {
    var cx = left + band * i + band / 2;
    var hit = svg("rect", { "class": "hit", x: left + band * i, y: top, width: band, height: plotH });
    tippable(hit, dayName(d.iso, true) + ": " + plural(d.replies, "reply", "replies") + " · " + d.people + " coming");
    s.appendChild(hit);
    var col = svg("path", { "class": "col" });
    if (d.replies > 0) {
      var x0 = cx - barW / 2, yt = y(d.replies), h = top + plotH - yt, r = Math.min(4, barW / 2, h);
      col.setAttribute("d", "M" + x0 + "," + (yt + h) + "V" + (yt + r) + "Q" + x0 + "," + yt + " " + (x0 + r) + "," + yt +
        "H" + (x0 + barW - r) + "Q" + (x0 + barW) + "," + yt + " " + (x0 + barW) + "," + (yt + r) + "V" + (yt + h) + "Z");
    }
    s.appendChild(col);
    if (i === peak) {
      var val = svg("text", { "class": "value", x: cx, y: y(d.replies) - 5, "text-anchor": "middle" });
      val.textContent = String(d.replies);
      s.appendChild(val);
    }
    if (i % every === 0 || i === days.length - 1) {
      var lab = svg("text", { x: cx, y: H - 6, "text-anchor": "middle" });
      lab.textContent = i === 0 || d.iso.slice(8) === "01" ? dayName(d.iso, false) : String(+d.iso.slice(8));
      s.appendChild(lab);
    }
  });
  s.appendChild(svg("line", { "class": "base", x1: left, x2: W - right, y1: top + plotH, y2: top + plotH }));
  host.appendChild(s);
}
function drawDash() {
  hideTip();
  var d = document.getElementById("dash");
  d.textContent = "";
  var c = { attending: 0, "with": 0, declined: 0, waiting: 0 }, coming = 0, sent = 0;
  ROWS.forEach(function (r) {
    c[r.status]++;
    if (r.status === "attending") coming += r.coming;
    if (r.sent) sent++;
  });
  var total = ROWS.length;

  var hero = panel("");
  hero.className += " hero";
  hero.appendChild(el("div", "num", String(coming)));
  hero.appendChild(el("div", "label", coming === 1 ? "person coming" : "people coming"));
  hero.appendChild(el("div", "caption", "From " + plural(c.attending, "reply", "replies") + " · " + c.waiting + " still to reply"));
  d.appendChild(hero);

  var guests = panel("Guests with a link: " + total);
  var bar = el("div", "bar");
  PARTS.forEach(function (p) {
    var n = c[p[0]];
    if (!n) return;
    var seg = el("div", "seg");
    seg.style.flex = n + " 1 0px";
    seg.style.background = p[2];
    tippable(seg, p[1] + ": " + n + " (" + Math.round((n / total) * 100) + "%)");
    bar.appendChild(seg);
  });
  guests.appendChild(bar);
  var legend = el("ul", "legend");
  PARTS.forEach(function (p) {
    var li = el("li");
    var sw = el("span", "swatch");
    sw.style.background = p[2];
    li.appendChild(sw);
    li.appendChild(el("span", "", p[1]));
    li.appendChild(el("span", "lval", String(c[p[0]])));
    legend.appendChild(li);
  });
  guests.appendChild(legend);
  guests.appendChild(el("p", "caption", "“With a relative”: included in someone else’s reply from their household."));
  d.appendChild(guests);

  var sentPanel = panel("");
  var row = el("div", "row");
  row.appendChild(el("span", "", "Invitations sent"));
  row.appendChild(el("span", "lval", sent + " of " + total));
  sentPanel.appendChild(row);
  var meter = el("div", "meter");
  var fill = el("div");
  fill.style.width = (total ? (sent / total) * 100 : 0) + "%";
  meter.appendChild(fill);
  sentPanel.appendChild(meter);
  d.appendChild(sentPanel);

  // Replies by the day of each guest's latest answer.
  var byDay = {};
  var replied = ROWS.filter(function (r) { return (r.status === "attending" || r.status === "declined") && r.repliedAt; });
  replied.forEach(function (r) {
    var k = r.repliedAt.slice(0, 10);
    if (!byDay[k]) byDay[k] = { replies: 0, people: 0 };
    byDay[k].replies++;
    byDay[k].people += r.coming;
  });
  var perDay = panel("Replies per day");
  var keys = Object.keys(byDay).sort();
  if (!keys.length) perDay.appendChild(el("p", "caption", "No replies yet."));
  else {
    var first = dayNum(keys[0]), last = Math.max(dayNum(keys[keys.length - 1]), dayNum(cairoToday()));
    if (last - first > 27) first = last - 27;
    var days = [];
    for (var n = first; n <= last; n++) {
      var iso = isoOf(n), v = byDay[iso] || { replies: 0, people: 0 };
      days.push({ iso: iso, replies: v.replies, people: v.people });
    }
    var host = el("div", "chart");
    perDay.appendChild(host);
    columns(host, days);
    perDay.appendChild(el("p", "caption", "By the day of each guest’s latest answer. Tap a day for its numbers."));
    var det = el("details");
    det.appendChild(el("summary", "", "Show as a table"));
    var table = el("table", "nums");
    var head = el("tr");
    ["Day", "Replies", "People coming"].forEach(function (h) { head.appendChild(el("th", "", h)); });
    table.appendChild(head);
    days.filter(function (x) { return x.replies; }).forEach(function (x) {
      var tr = el("tr");
      tr.appendChild(el("td", "", dayName(x.iso, true)));
      tr.appendChild(el("td", "", String(x.replies)));
      tr.appendChild(el("td", "", String(x.people)));
      table.appendChild(tr);
    });
    det.appendChild(table);
    perDay.appendChild(det);
  }
  d.appendChild(perDay);

  if (replied.length) {
    var latest = panel("Latest replies");
    var list = el("ul", "latest");
    replied.slice().sort(function (a, b) { return a.repliedAt < b.repliedAt ? 1 : -1; }).slice(0, 6).forEach(function (r) {
      // The page reads left to right; an Arabic name keeps its own direction inside its bdi.
      var li = el("li");
      var top = el("div", "row");
      var who = el("bdi", "name", r.name);
      who.dir = "auto";
      top.appendChild(who);
      top.appendChild(el("span", "lval", r.status === "attending" ? "Attending · " + r.coming : "Declined"));
      li.appendChild(top);
      li.appendChild(el("div", "meta", dayName(r.repliedAt.slice(0, 10), true) + " " + r.repliedAt.slice(11, 16)));
      list.appendChild(li);
    });
    latest.appendChild(list);
    d.appendChild(latest);
  }
}
document.querySelectorAll("[data-tab]").forEach(function (b) {
  b.addEventListener("click", function () {
    tab = b.getAttribute("data-tab");
    document.querySelectorAll("[data-tab]").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    document.getElementById("sendControls").hidden = tab !== "send";
    document.getElementById("sendView").hidden = tab !== "send";
    document.getElementById("dash").hidden = tab !== "dash";
    if (tab === "dash") drawDash(); else hideTip();
  });
});
var resizing = null;
window.addEventListener("resize", function () {
  clearTimeout(resizing);
  resizing = setTimeout(function () { if (tab === "dash") drawDash(); }, 150);
});
draw();
</script>
</body>
</html>`;
}
