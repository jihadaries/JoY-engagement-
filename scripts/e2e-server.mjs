// Starts an isolated local server for the Playwright tests: a throwaway D1 database under
// .wrangler/e2e, seeded with fictional guests, and a throwaway token key. Never touches
// production or your own local development data.
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const PORT = process.env.E2E_PORT ?? "8789";
const PERSIST = ".wrangler/e2e";
const VARS = ".wrangler/e2e.vars";
const env = { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true", D1_PERSIST_TO: PERSIST, DEV_VARS_FILE: VARS };

rmSync(PERSIST, { recursive: true, force: true });
mkdirSync(PERSIST, { recursive: true });
const TOKEN_KEY = randomBytes(32).toString("base64");
writeFileSync(VARS, `TOKEN_KEY=${TOKEN_KEY}\nDEV_ADMIN_EMAIL=organizer@example.com\n`);

const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit", env });
if (!process.env.E2E_SKIP_BUILD) run("npm", ["run", "build"]);
run("npx", ["wrangler", "d1", "migrations", "apply", "jy-invitations", "--local", "--persist-to", PERSIST]);
run("node", ["scripts/seed-dev.mjs"]);

// Explicit bindings win over any personal .dev.vars in the project folder.
const args = ["wrangler", "pages", "dev", "dist", "--port", PORT, "--ip", "127.0.0.1", "--persist-to", PERSIST, "--show-interactive-dev-session=false"];
args.push("--binding", `TOKEN_KEY=${TOKEN_KEY}`, "--binding", "DEV_ADMIN_EMAIL=organizer@example.com");
const server = spawn("npx", args, { stdio: "inherit", env });
const stop = () => server.kill("SIGTERM");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => process.exit(code ?? 0));
