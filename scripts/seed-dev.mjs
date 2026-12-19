// Seeds the LOCAL D1 database with fictional guests for development and tests.
// Never run against production. Tokens are fixed so tests can open known links.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { webcrypto as crypto } from "node:crypto";

const vars = Object.fromEntries(
  readFileSync(process.env.DEV_VARS_FILE ?? ".dev.vars", "utf8")
    .split("\n")
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
if (!vars.TOKEN_KEY) throw new Error("Set TOKEN_KEY in .dev.vars first (see .dev.vars.example)");

const b64url = (bytes) => Buffer.from(bytes).toString("base64url");
const key = await crypto.subtle.importKey("raw", Buffer.from(vars.TOKEN_KEY, "base64"), "AES-GCM", false, ["encrypt"]);
async function tokenColumns(token) {
  const hash = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))).toString("hex");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token)));
  return { hash, enc: b64url(Buffer.concat([iv, ct])) };
}

// Fictional guests only.
export const SEED_GUESTS = [
  { id: "11111111-1111-4111-8111-111111111111", token: "demoNourArabic00000001", name: "نور", lang: "ar", side: "jihad", household: "عائلة نور" },
  { id: "22222222-2222-4222-8222-222222222222", token: "demoAlexEnglish0000001", name: "Alex", lang: "en", side: "yasser", household: null },
  { id: "33333333-3333-4333-8333-333333333333", token: "demoSaraHousehold00001", name: "سارة", lang: "ar", side: "both", household: "بيت سارة وعمر" },
  { id: "44444444-4444-4444-8444-444444444444", token: "demoOmarHousehold00001", name: "عمر", lang: "ar", side: "both", household: "بيت سارة وعمر" },
];

const q = (v) => (v === null ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);
const now = new Date().toISOString();
let sql = "DELETE FROM attendee; DELETE FROM rsvp; DELETE FROM rsvp_audit; DELETE FROM invitation; DELETE FROM rate_limit;\n";
sql += "UPDATE event_config SET start_time='15:00', time_is_final=1, venue_ar=NULL, venue_en=NULL, venue_is_final=0, map_url=NULL, rsvp_deadline='2027-01-15' WHERE id=1;\n";
for (const g of SEED_GUESTS) {
  const { hash, enc } = await tokenColumns(g.token);
  sql += `INSERT INTO invitation (id, token_hash, token_enc, display_name, preferred_language, host_side, household, phone, notes, status, created_at, updated_at) VALUES (${q(g.id)}, ${q(hash)}, ${q(enc)}, ${q(g.name)}, ${q(g.lang)}, ${q(g.side)}, ${q(g.household)}, NULL, NULL, 'active', ${q(now)}, ${q(now)});\n`;
}
mkdirSync(".wrangler", { recursive: true });
writeFileSync(".wrangler/seed-dev.sql", sql);
// D1_PERSIST_TO lets the e2e tests use their own throwaway local database.
const persist = process.env.D1_PERSIST_TO ? ["--persist-to", process.env.D1_PERSIST_TO] : [];
execFileSync("npx", ["wrangler", "d1", "execute", "jy-invitations", "--local", ...persist, "--file", ".wrangler/seed-dev.sql"], { stdio: "inherit" });
console.log("Seeded fictional guests. Try http://localhost:8788/invite/" + SEED_GUESTS[0].token);
