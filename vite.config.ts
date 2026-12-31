import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin, type UserConfig } from "vite";

const root = import.meta.dirname;

// The Google Sheet's web app address (guides/SETUP.md). SHEET_API overrides it in tests.
const live = JSON.parse(readFileSync(resolve(root, "live.config.json"), "utf8")) as { sheetApi: string; siteUrl: string };
const sheetApi = process.env.SHEET_API ?? live.sheetApi;

/**
 * GitHub Pages can't send security headers, so the live page carries its rules in a <meta> tag:
 * it may only load its own files and talk to the Google Sheet's script.
 */
function securityMeta(api: string): Plugin {
  const sheetOrigin = api ? new URL(api).origin : "https://script.google.com";
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    // Apps Script answers from script.google.com via a redirect to script.googleusercontent.com.
    `connect-src ${sheetOrigin} https://script.googleusercontent.com`,
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ].join("; ");
  return {
    name: "security-meta",
    transformIndexHtml: (html) =>
      html.replace(/<meta charset="utf-8">/, `$&\n<meta http-equiv="Content-Security-Policy" content="${csp}">`),
  };
}

export default defineConfig(({ mode }): UserConfig => {
  const define = { __SHEET_API__: JSON.stringify(sheetApi) };
  const target = ["es2020", "safari15"];
  // `vite build --mode pages` (npm run build:pages): the GitHub Pages demo in docs/demo/.
  // Same guest page and story, but ./api is swapped for a local-only demo with sample guests.
  if (mode === "pages") {
    return {
      base: "./",
      define,
      resolve: { alias: [{ find: /^\.\/api$/, replacement: resolve(root, "src/invite/demo-api.ts") }] },
      build: {
        target,
        // PAGES_OUT=docs/preview builds a side-by-side preview (npm run build:preview).
        outDir: process.env.PAGES_OUT ?? "docs/demo",
        emptyOutDir: true,
        rollupOptions: { input: { invite: resolve(root, "invite.html") } },
      },
    };
  }
  // The live invitation (npm run build:live, into the top of docs/), talking to the Google Sheet.
  return {
    base: "./",
    define,
    plugins: [securityMeta(sheetApi)],
    build: {
      target,
      outDir: process.env.LIVE_OUT ?? "dist",
      emptyOutDir: true,
      rollupOptions: { input: { invite: resolve(root, "invite.html") } },
    },
  };
});
