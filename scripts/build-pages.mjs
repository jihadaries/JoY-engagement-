// Builds the GitHub Pages demo into docs/ (served by GitHub Pages from main /docs).
// It contains fictional sample guests only. Replies stay in the visitor's browser.
//
// With PAGES_OUT=docs/preview (npm run build:preview) it builds a preview of a new version next
// to the current demo, at <demo address>/preview/, so both can be compared on a phone.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

// Link previews (WhatsApp etc.) need absolute URLs. Override with PAGES_URL if the address changes.
const OUT = process.env.PAGES_OUT ?? "docs";
const PAGES_URL = (process.env.PAGES_URL ?? `https://jihadaries.github.io/JoY-engagement-/${OUT.replace(/^docs\/?/, "")}`).replace(/\/?$/, "/");

// Building the demo empties docs/: keep the live invitation (docs/invite/) out of the way meanwhile.
const LIVE = "docs/invite";
const STASH = ".live-stash";
const stash = OUT === "docs" && existsSync(LIVE);
if (stash) {
  rmSync(STASH, { recursive: true, force: true });
  renameSync(LIVE, STASH);
}
try {
  execFileSync("npx", ["vite", "build", "--mode", "pages"], { stdio: "inherit", env: { ...process.env, PAGES_OUT: OUT } });
} finally {
  if (stash) renameSync(STASH, LIVE);
}

renameSync(`${OUT}/invite.html`, `${OUT}/index.html`);
const html = readFileSync(`${OUT}/index.html`, "utf8")
  .replace(/(property="og:image" content=")[^"]*"/, `$1${PAGES_URL}og.jpg"`)
  .replace(/(property="og:url" content=")[^"]*"/, `$1${PAGES_URL}"`);
writeFileSync(`${OUT}/index.html`, html);
// Cloudflare-only files from public/ mean nothing on GitHub Pages.
if (OUT === "docs") writeFileSync("docs/.nojekyll", "");
console.log(`GitHub Pages demo built in ${OUT}/:`, readdirSync(OUT).join(", "));
