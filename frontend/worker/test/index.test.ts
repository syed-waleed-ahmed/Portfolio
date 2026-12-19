// The Worker's entry: its exports, and what it does with a path under /api/
// that is not the contact form.
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.ts";
import * as entry from "../index.ts";
import type { Env } from "../env.ts";

const env: Env = {
  ASSETS: { fetch: async () => new Response("file") },
  CONTACT_LIMITER: { idFromName: (name) => name, get: () => ({ fetch: async () => new Response() }) },
};

// A constant exported from the entry passes the type check, every other test
// and a dry run of the deploy, and then stops the Worker from starting.
test("the entry exports its handler and the Durable Object class, and nothing else", () => {
  for (const [name, value] of Object.entries(entry)) {
    if (name === "default") assert.equal(typeof (value as { fetch?: unknown }).fetch, "function");
    else assert.equal(typeof value, "function", `${name} is exported from worker/index.ts but is not a class`);
  }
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

test("any other path is handed to the assets binding", async () => {
  const response = await worker.fetch(new Request("https://www.syedwaleedahmed.me/somewhere"), env);
  assert.equal(await response.text(), "file");
});
