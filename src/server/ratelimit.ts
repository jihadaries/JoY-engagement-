import { hashToken } from "./tokens";

/**
 * Fixed-window rate limit stored in D1 (adequate for ~100 guests).
 * The IP is hashed so raw addresses are never stored.
 */
export async function rateLimited(db: D1Database, scope: string, ip: string, limit: number, windowSeconds = 60): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const window = Math.floor(now / windowSeconds);
  const ipHash = (await hashToken(`rl:${ip}`)).slice(0, 20);
  const bucket = `${scope}:${ipHash}:${window}`;
  const row = await db
    .prepare(
      `INSERT INTO rate_limit (bucket, count, expires_at) VALUES (?1, 1, ?2)
       ON CONFLICT(bucket) DO UPDATE SET count = count + 1
       RETURNING count`,
    )
    .bind(bucket, (window + 1) * windowSeconds)
    .first<{ count: number }>();
  if (Math.random() < 0.02) {
    await db.prepare("DELETE FROM rate_limit WHERE expires_at < ?1").bind(now).run();
  }
  return (row?.count ?? 0) > limit;
}
