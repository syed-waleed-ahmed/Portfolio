// The contact API, end to end in Node: real Requests through the handler, with
// the Turnstile check, the limiter, the mailer and the log replaced by
// recorders. Nothing here can send mail or reach Cloudflare, because none of
// them is the real one.
import test from "node:test";
import assert from "node:assert/strict";
import { handleContact, MAX_BODY_BYTES, type Deps } from "../contact.ts";
import type { Env } from "../env.ts";
import { TURNSTILE_FIELD, TURNSTILE_MAX_TOKEN, type ContactValues } from "../../src/shared/contact.ts";
import { TurnstileUnavailable } from "../turnstile.ts";

const ORIGIN = "https://www.syedwaleedahmed.me";
const TOKEN = "a-turnstile-token";
// What the form sends: the fields, and the token its widget earned.
const VALID = { name: "Jane", email: "jane@example.com", subject: "Hi", message: "Hello there, this is a test.", [TURNSTILE_FIELD]: TOKEN };
// The same message from a page whose script never ran.
const withoutToken = (): Record<string, string> => {
  const body: Record<string, string> = { ...VALID };
  delete body[TURNSTILE_FIELD];
  return body;
};

const configured: Env = {
  ASSETS: { fetch: async () => new Response("asset") },
  CONTACT_LIMITER: { idFromName: (name) => name, get: () => ({ fetch: async () => Response.json({ allowed: true }) }) },
  RESEND_API_KEY: "test-key",
  EMAIL_FROM: "portfolio@example.com",
  EMAIL_TO: "owner@example.com",
  TURNSTILE_SECRET_KEY: "test-secret",
};

function harness(overrides: Partial<Deps> = {}) {
  const sent: ContactValues[] = [];
  const events: Record<string, unknown>[] = [];
  const keys: string[] = [];
  // Each token handed to the check, with the request it came in.
  const checks: { token: string; request: Request }[] = [];
  // How often the day's cap for everyone was asked for a slot.
  const caps = { count: 0 };
  const deps: Deps = {
    verify: async (token, request) => {
      checks.push({ token, request });
      return true;
    },
    limit: async (key) => {
      keys.push(key);
      return { allowed: true };
    },
    cap: async () => {
      caps.count += 1;
      return { allowed: true };
    },
    send: async (values) => {
      sent.push(values);
    },
    log: (event) => events.push(event),
    ...overrides,
  };
  return { deps, sent, events, keys, checks, caps };
}

const post = (body: string | object, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN, "CF-Connecting-IP": "203.0.113.7", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

test("a valid message is sent, trimmed, and answered with ok", async () => {
  const h = harness();
  const response = await handleContact(post({ ...VALID, name: "  Jane  " }), configured, h.deps);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0]!.name, "Jane");
  assert.deepEqual(h.keys, ["v4:203.0.113.7"]);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("a tripped honeypot gets the same answer and nothing is sent", async () => {
  const h = harness();
  const real = await (await handleContact(post(VALID), configured, h.deps)).text();
  const trapped = await handleContact(post({ ...VALID, website: "http://spam.example" }), configured, h.deps);
  assert.equal(trapped.status, 200);
  assert.equal(await trapped.text(), real);
  assert.equal(h.sent.length, 1, "only the real message was sent");
  assert.ok(h.events.some((event) => event.event === "contact.honeypot"));
  assert.equal(h.caps.count, 1, "a trapped message uses none of the day's allowance");
});

test("a honeypot filled with anything but text is a trap too", async () => {
  const h = harness();
  for (const website of [true, 1, ["x"], { a: 1 }]) {
    assert.equal((await handleContact(post({ ...VALID, website }), configured, h.deps)).status, 200, JSON.stringify(website));
  }
  assert.equal(h.sent.length, 0);
  // What the form itself sends, and a client that leaves the field out.
  for (const body of [{ ...VALID, website: "" }, { ...VALID, website: "   " }, { ...VALID, website: null }, VALID]) {
    await handleContact(post(body), configured, h.deps);
  }
  assert.equal(h.sent.length, 4);
});

test("invalid input is a 400 naming the field, and costs no quota", async () => {
  const h = harness();
  const response = await handleContact(post({ ...VALID, email: "not-an-email" }), configured, h.deps);
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { ok: false, error: "Enter a valid email address, like name@example.com.", field: "email" });
  assert.equal(h.sent.length, 0);
  assert.equal(h.keys.length, 0, "the limiter was not consulted");
});

test("malformed JSON is a 400 and costs no quota", async () => {
  const h = harness();
  const response = await handleContact(post("{not json"), configured, h.deps);
  assert.equal(response.status, 400);
  assert.equal(h.keys.length, 0, "the limiter was not consulted");
});

test("a body over the cap is a 413, whether or not it declares its length", async () => {
  const h = harness();
  const big = JSON.stringify({ ...VALID, message: "x".repeat(MAX_BODY_BYTES) });
  assert.equal((await handleContact(post(big), configured, h.deps)).status, 413);
  assert.equal((await handleContact(post(VALID, { "Content-Length": String(MAX_BODY_BYTES + 1) }), configured, h.deps)).status, 413);
  assert.equal(h.keys.length, 0);
});

test("a body with no declared length is refused at the cap, not read to its end", async () => {
  const h = harness();
  const piece = new TextEncoder().encode("x".repeat(1024));
  let pieces = 0;
  // Far more than the cap, handed over a kilobyte at a time on request.
  const endless = new ReadableStream<Uint8Array>({
    pull(controller) {
      pieces += 1;
      if (pieces > 10_000) controller.close();
      else controller.enqueue(piece);
    },
  });
  const request = new Request(`${ORIGIN}/api/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: endless,
    duplex: "half",
  } as RequestInit);
  assert.equal((await handleContact(request, configured, h.deps)).status, 413);
  assert.ok(pieces < 2 * (MAX_BODY_BYTES / 1024), `read ${pieces} KB of a body capped at ${MAX_BODY_BYTES / 1024} KB`);
});

test("the largest message the field caps allow fits under the body cap, in any script and either encoding", async () => {
  const h = harness();
  // One character that takes three bytes as text and nine in a form post.
  for (const fill of ["m", "\u5B57"]) {
    const largest = {
      name: fill.repeat(100),
      email: `${"e".repeat(88)}@example.co`,
      subject: fill.repeat(200),
      message: fill.repeat(5000),
      website: "",
      [TURNSTILE_FIELD]: "t".repeat(TURNSTILE_MAX_TOKEN),
    };
    assert.equal((await handleContact(post(largest), configured, h.deps)).status, 200, "as JSON");
    const form = post(new URLSearchParams(largest).toString(), { "Content-Type": "application/x-www-form-urlencoded" });
    assert.equal((await handleContact(form, configured, h.deps)).status, 200, "as a form post");
  }
  assert.equal(h.sent.length, 4);
  assert.equal(h.sent[3]!.message.length, 5000);
});

test("the Turnstile token is checked once, with the request it came in, before any quota is used", async () => {
  const h = harness();
  await handleContact(post(VALID), configured, h.deps);
  assert.equal(h.checks.length, 1);
  assert.equal(h.checks[0]!.token, TOKEN);
  assert.equal(h.checks[0]!.request.headers.get("CF-Connecting-IP"), "203.0.113.7");
  // An invalid message is refused before its token is spent.
  await handleContact(post({ ...VALID, email: "not-an-email" }), configured, h.deps);
  assert.equal(h.checks.length, 1);
});

test("a message without a token, or with one too long to be real, is a 403 and nothing is asked or sent", async () => {
  const h = harness();
  const bare = withoutToken();
  for (const body of [bare, { ...VALID, [TURNSTILE_FIELD]: "" }, { ...VALID, [TURNSTILE_FIELD]: 7 }, { ...VALID, [TURNSTILE_FIELD]: "t".repeat(TURNSTILE_MAX_TOKEN + 1) }]) {
    const response = await handleContact(post(body), configured, h.deps);
    assert.equal(response.status, 403, JSON.stringify(body).slice(0, 80));
    assert.match((await response.json()).error, /did not pass/);
  }
  assert.equal(h.checks.length, 0, "Cloudflare was not asked");
  assert.equal(h.keys.length, 0, "the limiter was not consulted");
  assert.equal(h.sent.length, 0);
  assert.ok(h.events.some((event) => event.event === "contact.turnstile_missing"));
});

test("a plain form post, as from a page without its script, is told the form needs JavaScript", async () => {
  const h = harness();
  const bare = withoutToken();
  const form = new URLSearchParams({ ...bare, website: "" }).toString();
  const response = await handleContact(post(form, { "Content-Type": "application/x-www-form-urlencoded" }), configured, h.deps);
  assert.equal(response.status, 403);
  const html = await response.text();
  assert.match(html, /needs JavaScript/);
  assert.match(html, /mailto:/, "the page still offers the address");
  assert.equal(h.sent.length, 0);
});

test("a token Cloudflare does not vouch for is a 403, and costs no quota", async () => {
  const h = harness({ verify: async () => false });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /Reload the page/);
  assert.equal(h.keys.length, 0, "the limiter was not consulted");
  assert.equal(h.caps.count, 0);
  assert.equal(h.sent.length, 0);
  assert.ok(h.events.some((event) => event.event === "contact.turnstile_failed"));
});

test("a Turnstile check that cannot answer is a 503 that names nothing, and nothing is sent", async () => {
  const h = harness({
    verify: async () => {
      throw new TurnstileUnavailable("siteverify answered 500");
    },
  });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /siteverify|500|Turnstile/);
  assert.equal(h.sent.length, 0);
  assert.ok(h.events.some((event) => event.event === "contact.turnstile_error" && event.reason === "TurnstileUnavailable"));
});

test("without the Turnstile secret the API says so with a 503, and nothing is checked or sent", async () => {
  const h = harness();
  const response = await handleContact(post(VALID), { ...configured, TURNSTILE_SECRET_KEY: undefined }, h.deps);
  assert.equal(response.status, 503);
  assert.equal(h.checks.length, 0);
  assert.equal(h.sent.length, 0);
  assert.ok(h.events.some((event) => event.event === "contact.not_configured" && event.missing === "turnstile"));
});

test("a refused limiter is a 429 with Retry-After, and nothing is sent", async () => {
  const h = harness({ limit: async () => ({ allowed: false, retryAfter: 120 }) });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "120");
  assert.equal(h.sent.length, 0);
});

test("once the day's cap for everyone is reached, the form says so and nothing is sent", async () => {
  const h = harness({ cap: async () => ({ allowed: false, retryAfter: 7200 }) });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Retry-After"), "7200");
  assert.equal(h.sent.length, 0);
  assert.ok(h.events.some((event) => event.event === "contact.capped"));
  // Without JavaScript the page that comes back still offers the address.
  const form = new URLSearchParams({ ...VALID, website: "" }).toString();
  const page = await handleContact(post(form, { "Content-Type": "application/x-www-form-urlencoded" }), configured, h.deps);
  assert.match(await page.text(), /mailto:/);
});

test("the day's cap counts only messages that are about to be sent", async () => {
  const h = harness();
  await handleContact(post({ ...VALID, email: "not-an-email" }), configured, h.deps);
  await handleContact(post({ ...VALID, website: "http://spam.example" }), configured, h.deps);
  await handleContact(post(VALID), { ...configured, RESEND_API_KEY: undefined }, h.deps);
  assert.equal(h.caps.count, 0, "invalid, trapped and unconfigured requests use none of it");
  await handleContact(post(VALID), configured, h.deps);
  assert.equal(h.caps.count, 1);
});

test("a cap that cannot answer is a 503, and nothing is sent", async () => {
  const h = harness({
    cap: async () => {
      throw new Error("Durable Object unavailable");
    },
  });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 503);
  assert.equal(h.sent.length, 0);
});

test("a limiter that fails is a 503, and nothing is sent", async () => {
  const h = harness({
    limit: async () => {
      throw new Error("Durable Object unavailable");
    },
  });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /Durable/);
  assert.equal(h.sent.length, 0);
  assert.ok(h.events.some((event) => event.event === "contact.limiter_error"));
});

test("another site's form is refused; a request with no Origin is not", async () => {
  const h = harness();
  assert.equal((await handleContact(post(VALID, { Origin: "https://evil.example" }), configured, h.deps)).status, 403);
  const request = post(VALID);
  request.headers.delete("Origin");
  assert.equal((await handleContact(request, configured, h.deps)).status, 200);
});

test("other methods and content types are refused", async () => {
  const h = harness();
  assert.equal((await handleContact(new Request(`${ORIGIN}/api/contact`), configured, h.deps)).status, 405);
  assert.equal((await handleContact(post("text", { "Content-Type": "text/plain" }), configured, h.deps)).status, 415);
});

test("without the mail secrets the API says so with a 503", async () => {
  const h = harness();
  const response = await handleContact(post(VALID), { ...configured, RESEND_API_KEY: undefined }, h.deps);
  assert.equal(response.status, 503);
  assert.equal(h.sent.length, 0);
});

test("a failed delivery is a 502 that repeats nothing from the provider", async () => {
  const { EmailDeliveryError } = await import("../mailer.ts");
  const h = harness({
    send: async () => {
      throw new EmailDeliveryError("Resend answered 403", 403);
    },
  });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /Resend|403/);
});

test("an unexpected error is a generic 500", async () => {
  const h = harness({
    send: async () => {
      throw new TypeError("boom: secret detail");
    },
  });
  const response = await handleContact(post(VALID), configured, h.deps);
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /boom|secret/);
});

test("a form post that carries a token is sent, and gets a page back", async () => {
  const h = harness();
  const form = new URLSearchParams({ ...VALID, website: "" }).toString();
  const response = await handleContact(post(form, { "Content-Type": "application/x-www-form-urlencoded" }), configured, h.deps);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type") ?? "", /text\/html/);
  assert.match(await response.text(), /Message sent/);
  assert.equal(h.sent.length, 1);
});

test("a plain form post that does not validate gets a page with a way back", async () => {
  const h = harness();
  const form = new URLSearchParams({ ...VALID, email: "<b>nope</b>", website: "" }).toString();
  const response = await handleContact(post(form, { "Content-Type": "application/x-www-form-urlencoded" }), configured, h.deps);
  assert.equal(response.status, 400);
  const html = await response.text();
  assert.match(html, /Message not sent/);
  assert.match(html, /Back button/);
  assert.doesNotMatch(html, /<b>nope/, "nothing the visitor typed is echoed");
});

test("every answer from the API carries its own security headers", async () => {
  const h = harness();
  for (const response of [await handleContact(post(VALID), configured, h.deps), await handleContact(post("{not json"), configured, h.deps), await handleContact(new Request(`${ORIGIN}/api/contact`), configured, h.deps)]) {
    assert.equal(response.headers.get("Strict-Transport-Security"), "max-age=31536000; includeSubDomains");
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  }
});

test("the log records events, never what the visitor typed", async () => {
  const h = harness();
  await handleContact(post(VALID), configured, h.deps);
  await handleContact(post({ ...VALID, website: "x" }), configured, h.deps);
  const logged = JSON.stringify(h.events);
  for (const value of Object.values(VALID)) assert.ok(!logged.includes(value), `the log holds "${value}"`);
});

test("the Turnstile check asks Cloudflare with the secret, the token and the visitor's address", async () => {
  const { verifyTurnstile, SITEVERIFY } = await import("../turnstile.ts");
  const real = globalThis.fetch;
  const asked: { url: string; form: FormData }[] = [];
  let outcome: unknown = {};
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    asked.push({ url, form: init.body as FormData });
    return Response.json(outcome);
  }) as typeof fetch;
  try {
    const request = post(VALID);
    outcome = { success: true, hostname: "www.syedwaleedahmed.me", action: "contact" };
    assert.equal(await verifyTurnstile(TOKEN, request, configured), true);
    assert.equal(asked[0]!.url, SITEVERIFY);
    assert.equal(asked[0]!.form.get("secret"), "test-secret");
    assert.equal(asked[0]!.form.get("response"), TOKEN);
    assert.equal(asked[0]!.form.get("remoteip"), "203.0.113.7");
    // A token earned on another host or by another widget action is refused.
    outcome = { success: true, hostname: "evil.example", action: "contact" };
    assert.equal(await verifyTurnstile(TOKEN, request, configured), false);
    outcome = { success: true, hostname: "www.syedwaleedahmed.me", action: "login" };
    assert.equal(await verifyTurnstile(TOKEN, request, configured), false);
    outcome = { success: false, "error-codes": ["invalid-input-response"] };
    assert.equal(await verifyTurnstile(TOKEN, request, configured), false);
    // Cloudflare's test keys pass on a local run, and never on the site.
    outcome = { success: true, hostname: "example.com", metadata: { result_with_testing_key: true } };
    assert.equal(await verifyTurnstile(TOKEN, request, configured), false);
    assert.equal(await verifyTurnstile(TOKEN, new Request("http://localhost:8787/api/contact", { method: "POST" }), configured), true);
  } finally {
    globalThis.fetch = real;
  }
});

test("a Turnstile check Cloudflare does not answer properly is unavailable, not a pass", async () => {
  const { verifyTurnstile, TurnstileUnavailable: Unavailable } = await import("../turnstile.ts");
  const real = globalThis.fetch;
  try {
    for (const reply of [() => new Response("oops", { status: 500 }), () => new Response("not json"), () => Promise.reject(new TypeError("network"))]) {
      globalThis.fetch = (async () => reply()) as typeof fetch;
      await assert.rejects(verifyTurnstile(TOKEN, post(VALID), configured), Unavailable);
    }
  } finally {
    globalThis.fetch = real;
  }
});
