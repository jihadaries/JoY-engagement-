import type { Env } from "../src/server/env";
import { SECURITY_HEADERS, errors } from "../src/server/http";

// Applies security headers to every Function response (the _headers file only covers static files)
// and turns unexpected exceptions into a generic error without leaking details or guest data.
export const onRequest: PagesFunction<Env> = async (ctx) => {
  let response: Response;
  try {
    response = await ctx.next();
  } catch {
    response = errors.server();
  }
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  return out;
};
