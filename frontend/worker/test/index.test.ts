// The Worker's entry: its exports, a message on its way through all of it, what
// it does with a path under /api/ that is not the contact form, and the 404 page.
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.ts";
import * as entry from "../index.ts";
import type { Env, Stub } from "../env.ts";
import { ContactLimiter } from "../limiter.ts";
import { RESEND_URL } from "../mailer.ts";
import { SITEVERIFY } from "../turnstile.ts";

const env: Env = {
  ASSETS: { fetch: async () => new Response("file") },
  CONTACT_LIMITER: { idFromName: (name) => name, get: () => ({ fetch: async () => new Response() }) },
};

// A constant exported from the entry passes the type check, every other test
// and a dry run of the deploy, and then stops the Worker from starting.
test("the entry exports its handler and the Durable Object class, and nothing else", () => {
  assert.deepEqual(Object.keys(entry).sort(), ["ContactLimiter", "default"]);
  assert.equal(typeof entry.default.fetch, "function");
  assert.equal(entry.ContactLimiter, ContactLimiter);
});

// The other tests of the API put recorders in place of the check, the limits
// and the mailer. Here they are the real ones, and only Cloudflare and Resend
// are not, so a part that is left out or wired to another is noticed.
test("a message goes through the check and both limits to Resend, and the sixth in a quarter of an hour goes no further", async (t) => {
  const HOST = "www.syedwaleedahmed.me";
  const objects = new Map<string, Stub>();
  const newLimiter = () => {
    const data = new Map<string, unknown>();
    return new ContactLimiter({
      storage: {
        get: async <T,>(key: string) => data.get(key) as T | undefined,
        put: async (key, value) => void data.set(key, value),
        deleteAll: async () => data.clear(),
        setAlarm: async () => {},
      },
    });
  };
  const live: Env = {
    ...env,
    CONTACT_LIMITER: {
      idFromName: (name) => name,
      get: (id) => {
        const name = String(id);
        if (!objects.has(name)) objects.set(name, newLimiter());
        return objects.get(name)!;
      },
    },
    RESEND_API_KEY: "key",
    EMAIL_FROM: "from@example.com",
    EMAIL_TO: "to@example.com",
    TURNSTILE_SECRET_KEY: "secret",
  };
  const asked: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    asked.push(url);
    return Response.json(url === SITEVERIFY ? { success: true, hostname: HOST, action: "contact" } : { id: "re_1" });
  });
  const lines = t.mock.method(console, "log", () => {});
  const send = (address: string) =>
    worker.fetch(
      new Request(`https://${HOST}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: `https://${HOST}`, "CF-Connecting-IP": address },
        body: JSON.stringify({ name: "Jane", email: "jane@example.com", subject: "Hi", message: "Hello", "cf-turnstile-response": "token" }),
      }),
      live
    );

  for (let i = 1; i <= 5; i += 1) assert.equal((await send("203.0.113.7")).status, 200, `message ${i}`);
  assert.deepEqual(asked, Array(5).fill([SITEVERIFY, RESEND_URL]).flat());
  assert.equal((await send("203.0.113.7")).status, 429);
  assert.equal(asked.filter((url) => url === RESEND_URL).length, 5, "the sixth was not sent");
  assert.equal((await send("203.0.113.8")).status, 200, "another client has a quota of their own");
  assert.deepEqual([...objects.keys()].sort(), ["everyone", "v4:203.0.113.7", "v4:203.0.113.8"]);
  assert.deepEqual(
    lines.mock.calls.map(({ arguments: [line] }) => JSON.parse(String(line)).event),
    [...Array(5).fill("contact.sent"), "contact.rate_limited", "contact.sent"]
  );
});

test("an unknown path under /api/ is the API's own 404, never the page", async () => {
  const response = await worker.fetch(new Request("https://www.syedwaleedahmed.me/api/nope"), env);
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), { ok: false, error: "Not found." });
});

test("the health check says whether the mail and Turnstile settings are present, and names none", async () => {
  const health = async (with_: Partial<Env>) => (await worker.fetch(new Request("https://www.syedwaleedahmed.me/api/health"), { ...env, ...with_ })).json();
  assert.deepEqual(await health({}), { status: "ok", mailer: "missing", turnstile: "missing" });
  assert.deepEqual(await health({ RESEND_API_KEY: "k", EMAIL_FROM: "a@example.com", EMAIL_TO: "b@example.com", TURNSTILE_SECRET_KEY: "s" }), {
    status: "ok",
    mailer: "configured",
    turnstile: "configured",
  });
});

// Answers as Cloudflare's asset server does with not_found_handling "none":
// a path that matches no file gets an empty 404 under the headers _headers
// gives that path, and /404 is the page the build wrote as 404.html.
const LONG = "public, max-age=31536000, immutable";
const SHORT = "public, max-age=0, must-revalidate";
const site: Env = {
  ...env,
  ASSETS: {
    fetch: async (request) => {
      const { pathname } = new URL(request.url);
      const headers = { "Cache-Control": pathname.startsWith("/assets/") ? LONG : SHORT, "X-Frame-Options": "DENY" };
      if (pathname === "/404" || pathname === "/it/404") {
        const known = request.headers.has("If-None-Match");
        return new Response(known ? null : pathname === "/404" ? "the 404 page" : "la pagina 404", { status: known ? 304 : 200, headers });
      }
      if (pathname === "/assets/index-abc123.js") return new Response("file", { headers });
      return new Response(null, { status: 404, headers });
    },
  },
};
const ask = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://www.syedwaleedahmed.me${path}`, init), site);

test("a path that matches no file gets the 404 page, which no browser keeps, whatever _headers says of the path", async () => {
  for (const path of ["/nope", "/assets/index-new456.js", "/assets/demo-new456.webm", "/fonts/new.woff2"]) {
    const response = await ask(path);
    assert.equal(response.status, 404, path);
    assert.equal(await response.text(), "the 404 page", path);
    assert.equal(response.headers.get("Cache-Control"), SHORT, path);
    // The page's own headers, so it is served under the CSP and the rest.
    assert.equal(response.headers.get("X-Frame-Options"), "DENY", path);
  }
});

test("below /it/ the 404 page is the Italian one", async () => {
  for (const [path, page] of [["/it/nope", "la pagina 404"], ["/italy", "the 404 page"]] as const) {
    const response = await ask(path);
    assert.equal(response.status, 404, path);
    assert.equal(await response.text(), page, path);
  }
});

test("a missing file asked for with a condition or by HEAD is still a 404", async () => {
  const conditional = await ask("/assets/index-new456.js", { headers: { "If-None-Match": '"v1"' } });
  assert.equal(conditional.status, 404);
  assert.equal(await conditional.text(), "the 404 page");
  const head = await ask("/assets/index-new456.js", { method: "HEAD" });
  assert.equal(head.status, 404);
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("Cache-Control"), SHORT);
});

test("a file is passed on as the assets binding serves it", async () => {
  const response = await ask("/assets/index-abc123.js");
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "file");
  assert.equal(response.headers.get("Cache-Control"), LONG);
});
