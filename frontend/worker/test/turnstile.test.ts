// What a Turnstile token is checked for, with Cloudflare's answer replaced.
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import type { Env } from "../env.ts";
import { SITEVERIFY, TurnstileUnavailable, verifyTurnstile } from "../turnstile.ts";

const HOST = "www.syedwaleedahmed.me";
const TOKEN = "a-turnstile-token";
const env = { TURNSTILE_SECRET_KEY: "test-secret" } as Env;

const post = (host = `https://${HOST}`) =>
  new Request(`${host}/api/contact`, { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.7" } });

const cloudflareAnswers = (t: TestContext, answer: () => Response | Promise<Response>) => t.mock.method(globalThis, "fetch", async () => answer());

test("the check asks Cloudflare with the secret, the token and the visitor's address", async (t) => {
  const fetch = cloudflareAnswers(t, () => Response.json({ success: true, hostname: HOST, action: "contact" }));
  assert.equal(await verifyTurnstile(TOKEN, post(), env), true);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [string, { body: FormData }];
  assert.equal(url, SITEVERIFY);
  assert.deepEqual(Object.fromEntries(init.body), { secret: "test-secret", response: TOKEN, remoteip: "203.0.113.7" });
});

test("a token Cloudflare refuses, or one earned on another host or by another widget, does not pass", async (t) => {
  for (const outcome of [
    { success: false, "error-codes": ["invalid-input-response"] },
    { success: true, hostname: "evil.example", action: "contact" },
    { success: true, hostname: HOST, action: "login" },
  ]) {
    cloudflareAnswers(t, () => Response.json(outcome));
    assert.equal(await verifyTurnstile(TOKEN, post(), env), false, JSON.stringify(outcome));
  }
});

test("Cloudflare's test keys pass on a local run, and never on the site", async (t) => {
  cloudflareAnswers(t, () => Response.json({ success: true, hostname: "example.com", metadata: { result_with_testing_key: true } }));
  assert.equal(await verifyTurnstile(TOKEN, post(), env), false);
  assert.equal(await verifyTurnstile(TOKEN, post("http://localhost:8787"), env), true);
});

test("a check Cloudflare does not answer properly is unavailable, not a pass", async (t) => {
  const pass = { success: true, hostname: HOST, action: "contact" };
  for (const answer of [() => Response.json(pass, { status: 500 }), () => new Response("not json"), () => Promise.reject(new TypeError("network"))]) {
    cloudflareAnswers(t, answer);
    await assert.rejects(verifyTurnstile(TOKEN, post(), env), TurnstileUnavailable);
  }
});
