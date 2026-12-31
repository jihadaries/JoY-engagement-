// Builds the GitHub Pages demo into docs/demo/, served at https://jihadaries.github.io/JoY-engagement-invitation/demo/.
// It contains fictional sample guests only. Replies stay in the visitor's browser.
// (The live invitation is at the top of docs/, built by npm run build:live.)
//
// With PAGES_OUT=docs/preview (npm run build:preview) it builds a preview of a new version next
// to the current demo, at …/JoY-engagement-invitation/preview/, so both can be compared on a phone. Building the main
// demo again (npm run build:pages) promotes the new version and removes the preview.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

const OUT = process.env.PAGES_OUT ?? "docs/demo";
// Link previews (WhatsApp etc.) need absolute URLs. Override with PAGES_URL if the address changes.
const PAGES_URL = (process.env.PAGES_URL ?? `https://jihadaries.github.io/JoY-engagement-invitation/${OUT.replace(/^docs\/?/, "")}`).replace(/\/?$/, "/");

execFileSync("npx", ["vite", "build", "--mode", "pages"], { stdio: "inherit", env: { ...process.env, PAGES_OUT: OUT } });

renameSync(`${OUT}/invite.html`, `${OUT}/index.html`);
const html = readFileSync(`${OUT}/index.html`, "utf8")
  .replace(/(property="og:image" content=")\.?\/?([^"]*)"/, `$1${PAGES_URL}$2"`)
  .replace(/(property="og:url" content=")[^"]*"/, `$1${PAGES_URL}"`);
writeFileSync(`${OUT}/index.html`, html);
if (OUT === "docs/demo" && existsSync("docs/preview")) {
  rmSync("docs/preview", { recursive: true, force: true });
  console.log("The preview is now the demo: removed docs/preview/.");
}
writeFileSync("docs/.nojekyll", "");
console.log(`GitHub Pages demo built in ${OUT}/:`, readdirSync(OUT).join(", "));
