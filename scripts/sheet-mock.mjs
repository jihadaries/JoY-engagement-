// A local stand-in for the live setup, for the browser tests and for trying the page:
// serves the built invitation at /invite/ and answers it at /exec with the real
// apps-script/Code.gs running against an in-memory Google Sheet of fictional guests.
//   node scripts/sheet-mock.mjs   then open http://127.0.0.1:8789/invite/#demoNourArabic00000001
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { createFakeAppsScript, loadSheetScript } from "./fake-apps-script.mjs";

const PORT = Number(process.env.E2E_PORT ?? 8789);
const SITE = ".e2e-site";

if (!process.env.E2E_SKIP_BUILD) {
  execFileSync("node", ["scripts/build-sheet-script.mjs"], { stdio: "inherit" });
  execFileSync("npx", ["vite", "build"], { stdio: "inherit", env: { ...process.env, LIVE_OUT: SITE, SHEET_API: `http://127.0.0.1:${PORT}/exec` } });
}

// Fictional guests only, with fixed link codes so tests can open known links.
export const SEED = [
  { name: "نور", language: "Arabic", household: "عائلة نور", token: "demoNourArabic00000001" },
  { name: "Alex", language: "English", household: "", token: "demoAlexEnglish0000001" },
  { name: "سارة", language: "Arabic", household: "بيت سارة وعمر", token: "demoSaraHousehold00001" },
  { name: "عمر", language: "Arabic", household: "بيت سارة وعمر", token: "demoOmarHousehold00001" },
];

const fake = createFakeAppsScript();
const gs = loadSheetScript(fake);
gs.setUpSheet();
const guests = fake.book.getSheetByName("Guests");
const header = guests.table()[0];
const col = (h) => header.indexOf(h) + 1;
SEED.forEach((g, i) => {
  guests.getRange(i + 2, col("Name")).setValue(g.name);
  guests.getRange(i + 2, col("Language")).setValue(g.language);
  guests.getRange(i + 2, col("Household")).setValue(g.household);
  guests.getRange(i + 2, col("Link code")).setValue(`'${g.token}`);
});
gs.createLinks(); // gives the guest IDs; every guest already has a link

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain" };

const body = (req) =>
  new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => resolve(data));
  });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const send = (status, type, content) => {
    res.writeHead(status, { "Content-Type": type, "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
    res.end(content);
  };
  if (req.method === "POST" && url.pathname === "/exec") return send(200, "application/json", JSON.stringify(gs.post(await body(req))));
  // Test hooks: clear one guest's reply, or read the whole sheet.
  if (req.method === "POST" && url.pathname === "/__reset") {
    const { token } = JSON.parse(await body(req));
    const row = SEED.findIndex((g) => g.token === token) + 2;
    if (row < 2) return send(404, "text/plain", "no such guest");
    guests.getRange(row, col("Reply data")).setValue("");
    fake.cache.clear();
    gs.refreshLists();
    return send(200, "application/json", "{}");
  }
  if (url.pathname === "/__sheet") return send(200, "application/json", JSON.stringify(Object.fromEntries(fake.book.getSheets().map((s) => [s.getName(), s.table()]))));
  if (url.pathname === "/") return send(200, "text/plain", "ok");
  if (url.pathname === "/invite") {
    res.writeHead(301, { Location: "/invite/" });
    return res.end();
  }
  if (url.pathname.startsWith("/invite/")) {
    const rel = url.pathname.slice("/invite/".length) || "invite.html";
    const file = normalize(join(SITE, rel));
    if (file.startsWith(SITE) && existsSync(file)) return send(200, TYPES[extname(file)] ?? "application/octet-stream", readFileSync(file));
  }
  send(404, "text/plain", "not found");
}).listen(PORT, "127.0.0.1", () => console.log(`Invitation with a stand-in Google Sheet: http://127.0.0.1:${PORT}/invite/#${SEED[0].token}`));
