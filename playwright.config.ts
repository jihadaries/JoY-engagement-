import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 8789);
export const PAGES_PORT = Number(process.env.E2E_PAGES_PORT ?? 8791);

// The tests share one stand-in Google Sheet and change guests' replies, so they run in order.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "off",
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    // WebKit/iPhone Safari must still be checked on a real iPhone before sending.
  ],
  webServer: [
    {
      // The live invitation with a stand-in Google Sheet running the real apps-script/Code.gs.
      command: "node scripts/sheet-mock.mjs",
      url: `http://127.0.0.1:${PORT}/`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { E2E_PORT: String(PORT) },
    },
    {
      // The GitHub Pages demo as committed in docs/, under a sub-path like github.io/<repo>/.
      // Serves all of docs/ as GitHub Pages does: the live page at /JoY-engagement-invitation/, the demo at /JoY-engagement-invitation/demo/.
      command: `npx vite preview --mode pages --base /JoY-engagement-invitation/ --port ${PAGES_PORT} --strictPort --host 127.0.0.1`,
      url: `http://127.0.0.1:${PAGES_PORT}/JoY-engagement-invitation/demo/`,
      env: { PAGES_OUT: "docs" },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
