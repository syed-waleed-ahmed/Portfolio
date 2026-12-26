// The 404 page, for a path that matches no file. Cloudflare can answer such a
// path itself, but under the headers _headers gives the path: a script missing
// from /assets/ would be cached for a year. A new version takes seconds to
// reach every location, so a browser that asked for a new script in between
// kept the 404 and could not run the page until the script's name changed.
import type { Stub } from "./env.ts";

export async function notFound(request: Request, assets: Stub): Promise<Response> {
  // dist/404.html is served at /404, with the headers of any other page, and
  // the Italian one at /it/404. The request's own headers stay out of it: a
  // condition could make it a 304.
  const page = await assets.fetch(new Request(new URL(new URL(request.url).pathname.startsWith("/it/") ? "/it/404" : "/404", request.url)));
  return new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers: page.headers });
}
