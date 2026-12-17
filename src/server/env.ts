export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** base64 of 32 random bytes. Secret. Encrypts stored link tokens. */
  TOKEN_KEY: string;
  /** Comma-separated organizer emails allowed into /admin. Secret (kept out of the public repo). */
  ADMIN_EMAILS?: string;
  /** e.g. "jy.cloudflareaccess.com" */
  ACCESS_TEAM_DOMAIN?: string;
  /** Application Audience (AUD) tag of the Cloudflare Access application. */
  ACCESS_AUD?: string;
  /** Local development only: honoured exclusively on localhost. */
  DEV_ADMIN_EMAIL?: string;
}

export type Ctx = EventContext<Env, string, Record<string, unknown>>;
