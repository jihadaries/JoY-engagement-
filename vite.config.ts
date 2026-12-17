import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: ["es2020", "safari15"],
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, "index.html"),
        invite: resolve(import.meta.dirname, "invite.html"),
        admin: resolve(import.meta.dirname, "admin/index.html"),
      },
    },
  },
  server: {
    // `npm run dev` serves the frontend only; API calls go to `npm run pages:dev` (wrangler) on 8788.
    proxy: { "/api": "http://127.0.0.1:8788" },
  },
});
