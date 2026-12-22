// The site's Worker. wrangler.jsonc sends only /api/* and the demo videos here.
// Cloudflare serves every other file, and the 404 page for a path that matches
// none, without running this at all.
import { API_HEADERS, handleContact, isContactRequest } from "./contact.ts";
import { mailerConfigured, turnstileConfigured, type Env } from "./env.ts";
import { handleMedia, isMediaRequest } from "./media.ts";

// The runtime reads every export of this module as a handler or a Durable
// Object class and refuses to start on anything else, so nothing else is
// exported from here.
export { ContactLimiter } from "./limiter.ts";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (isContactRequest(url)) return handleContact(request, env);
    if (url.pathname === "/api/health") {
      // Read by the deploy's verification: a deploy without the mail or
      // Turnstile secrets fails there, rather than in front of a visitor.
      const state = (set: boolean) => (set ? "configured" : "missing");
      return Response.json({ status: "ok", mailer: state(mailerConfigured(env)), turnstile: state(turnstileConfigured(env)) }, { headers: API_HEADERS });
    }
    if (url.pathname.startsWith("/api/")) return Response.json({ ok: false, error: "Not found." }, { status: 404, headers: API_HEADERS });
    if (isMediaRequest(url)) return handleMedia(request, env.ASSETS);
    // Not reached while those are the only routes sent here. If the routes
    // ever widen, the site is still served.
    return env.ASSETS.fetch(request);
  },
};
