// Builds the GitHub Pages demo into docs/ (served by GitHub Pages from main /docs).
// It contains fictional sample guests only. Replies stay in the visitor's browser.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

// Link previews (WhatsApp etc.) need absolute URLs. Override with PAGES_URL if the address changes.
const PAGES_URL = (process.env.PAGES_URL ?? "https://jihadaries.github.io/JoY-engagement-/").replace(/\/?$/, "/");

execFileSync("npx", ["vite", "build", "--mode", "pages"], { stdio: "inherit" });

renameSync("docs/invite.html", "docs/index.html");
const html = readFileSync("docs/index.html", "utf8")
  .replace(/(property="og:image" content=")[^"]*"/, `$1${PAGES_URL}og.jpg"`)
  .replace(/(property="og:url" content=")[^"]*"/, `$1${PAGES_URL}"`);
writeFileSync("docs/index.html", html);
// Cloudflare-only files from public/ mean nothing on GitHub Pages.
for (const f of ["_headers"]) if (existsSync(`docs/${f}`)) rmSync(`docs/${f}`);
writeFileSync("docs/.nojekyll", "");
console.log("GitHub Pages demo built in docs/:", readdirSync("docs").join(", "));
