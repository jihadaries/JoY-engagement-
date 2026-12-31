// Builds the live invitation into the top of docs/, served by GitHub Pages at
// https://jihadaries.github.io/JoY-engagement-invitation/#<link code>. The demo (docs/demo/) and preview
// (docs/preview/) beside it are left alone.
// It holds no guest data: each guest's page asks the Google Sheet's script for their own invitation.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const OUT = process.env.LIVE_OUT ?? "docs";
/** Folders of docs/ that belong to other builds. */
const KEEP = new Set(["demo", "preview"]);
const BUILD = ".live-build";

const config = JSON.parse(readFileSync("live.config.json", "utf8"));
const api = process.env.SHEET_API ?? config.sheetApi;
if (!process.env.SHEET_API && !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(api)) {
  console.error('Set "sheetApi" in live.config.json to the Google Sheet\'s web app address (guides/SETUP.md, step 4).');
  process.exit(1);
}
const SITE_URL = (process.env.SITE_URL ?? config.siteUrl).replace(/\/?$/, "/");

rmSync(BUILD, { recursive: true, force: true });
execFileSync("npx", ["vite", "build"], { stdio: "inherit", env: { ...process.env, LIVE_OUT: BUILD, SHEET_API: api } });

// Link previews (WhatsApp etc.) need absolute URLs. They show the generic invitation, never a name.
const html = readFileSync(`${BUILD}/invite.html`, "utf8")
  .replace(/(property="og:image" content=")\.?\/?([^"]*)"/, `$1${SITE_URL}$2"`)
  .replace(/(property="og:url" content=")[^"]*"/, `$1${SITE_URL}"`);
rmSync(`${BUILD}/invite.html`);
writeFileSync(`${BUILD}/index.html`, html);

// Replace the previous live files, and only those.
mkdirSync(OUT, { recursive: true });
for (const entry of readdirSync(OUT)) if (!KEEP.has(entry)) rmSync(`${OUT}/${entry}`, { recursive: true, force: true });
cpSync(BUILD, OUT, { recursive: true });
rmSync(BUILD, { recursive: true, force: true });
// GitHub Pages: serve the files as they are.
writeFileSync(`${OUT}/.nojekyll`, "");
console.log(`Live invitation built in ${OUT}/:`, readdirSync(OUT).filter((e) => !KEEP.has(e)).join(", "));
if (!existsSync(`${OUT}/demo`)) console.warn(`No ${OUT}/demo/: run npm run build:pages for the demo.`);
