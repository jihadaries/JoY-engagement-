import { resolve } from "node:path";
import { defineConfig, type UserConfig } from "vite";

const root = import.meta.dirname;

export default defineConfig(({ mode }): UserConfig => {
  // `vite build --mode pages` (npm run build:pages): the GitHub Pages demo in docs/.
  // Same guest page and story, but ./api is swapped for a local-only demo with sample guests.
  // The demo has no server, no real guests and no organizer view.
  if (mode === "pages") {
    return {
      base: "./",
      resolve: { alias: [{ find: /^\.\/api$/, replacement: resolve(root, "src/invite/demo-api.ts") }] },
      build: {
        target: ["es2020", "safari15"],
        // PAGES_OUT=docs/preview builds a side-by-side preview (npm run build:preview).
        outDir: process.env.PAGES_OUT ?? "docs",
        emptyOutDir: true,
        rollupOptions: { input: { invite: resolve(root, "invite.html") } },
      },
    };
  }
  return {
    build: {
      target: ["es2020", "safari15"],
      rollupOptions: {
        input: {
          index: resolve(root, "index.html"),
          invite: resolve(root, "invite.html"),
          admin: resolve(root, "admin/index.html"),
        },
      },
    },
    server: {
      // `npm run dev` serves the frontend only; API calls go to `npm run pages:dev` (wrangler) on 8788.
      proxy: { "/api": "http://127.0.0.1:8788" },
    },
  };
});
