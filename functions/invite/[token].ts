import type { Env } from "../../src/server/env";

// Serves the same static invitation shell for every /invite/<token> URL.
// The token is never rendered server-side; the page reads it and calls the API.
// Social preview tags get absolute URLs but stay generic (no guest name, no token).
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  let res = await env.ASSETS.fetch(new URL("/invite", url.origin));
  if (res.status >= 300 && res.status < 400 && res.headers.get("Location")) {
    res = await env.ASSETS.fetch(new URL(res.headers.get("Location")!, url.origin));
  }
  if (!res.ok) return new Response("Not found", { status: 404 });

  const rewritten = new HTMLRewriter()
    .on('meta[property="og:image"]', { element: (el) => void el.setAttribute("content", `${url.origin}/og.jpg`) })
    .on('meta[property="og:url"]', { element: (el) => void el.setAttribute("content", `${url.origin}/`) })
    .transform(res);

  const out = new Response(rewritten.body, rewritten);
  out.headers.set("Cache-Control", "private, no-cache");
  return out;
};
