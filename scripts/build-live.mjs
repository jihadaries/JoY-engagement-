// Builds the live invitation into docs/invite/, served by GitHub Pages at
// https://jihadaries.github.io/JoY-engagement-/invite/#<link code>.
// It holds no guest data: each guest's page asks the Google Sheet's script for their own invitation.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";

const OUT = process.env.LIVE_OUT ?? "docs/invite";
const config = JSON.parse(readFileSync("live.config.json", "utf8"));
const api = process.env.SHEET_API ?? config.sheetApi;
if (!process.env.SHEET_API && !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(api)) {
  console.error('Set "sheetApi" in live.config.json to the Google Sheet\'s web app address (guides/SETUP.md, step 4).');
  process.exit(1);
}
const SITE_URL = (process.env.SITE_URL ?? config.siteUrl).replace(/\/?$/, "/");

execFileSync("npx", ["vite", "build"], { stdio: "inherit", env: { ...process.env, LIVE_OUT: OUT, SHEET_API: api } });

renameSync(`${OUT}/invite.html`, `${OUT}/index.html`);
// Link previews (WhatsApp etc.) need absolute URLs. They show the generic invitation, never a name.
const html = readFileSync(`${OUT}/index.html`, "utf8")
  .replace(/(property="og:image" content=")[^"]*"/, `$1${SITE_URL}og.jpg"`)
  .replace(/(property="og:url" content=")[^"]*"/, `$1${SITE_URL}"`);
writeFileSync(`${OUT}/index.html`, html);
console.log(`Live invitation built in ${OUT}/:`, readdirSync(OUT).join(", "));
