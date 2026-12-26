// The email's escaping and what a send asks of Resend.
import test from "node:test";
import assert from "node:assert/strict";
import { composeMessage, EmailDeliveryError, RESEND_URL, sendContactEmail } from "../mailer.ts";
import type { Env } from "../env.ts";

const FIELDS = { name: "Jane <b>", email: "jane?bcc=intruder@example.com", subject: "Hi\r\nBcc: x@y.z", message: "<script>alert(1)</script>" };

// The one line of the text part that carries the subject.
const subjectLine = (text: string) => text.match(/^Subject: .*$/m)?.[0];

test("the email escapes HTML and keeps the sender's address from adding parameters", () => {
  const { html, subject, text, replyTo } = composeMessage(FIELDS, new Date("2026-11-25T10:00:00Z"));
  assert.ok(!html.includes("<script>"), "the message is escaped");
  assert.ok(!html.includes("<b>"), "the name is escaped");
  assert.ok(!html.includes("mailto:jane?bcc"), "the raw address reached a mailto: link");
  assert.ok(html.includes("mailto:jane%3Fbcc%3Dintruder@example.com"));
  assert.doesNotMatch(subject, /[\r\n]/, "the subject cannot carry a header");
  assert.equal(subjectLine(text), "Subject: Hi Bcc: x@y.z", "the line break is gone from the text part too");
  assert.equal(replyTo, "jane?bcc=intruder@example.com");
  assert.match(html, /25 Nov 2026, 10:00 UTC/);
});

test("no field can bring markup into the email", () => {
  const markup = `"><img src=x onerror='alert(1)'>&`;
  for (const field of ["name", "email", "subject", "message"] as const) {
    const { html } = composeMessage({ name: "Jane", email: "jane@example.com", subject: "Hi", message: "Hello", [field]: markup });
    assert.ok(!html.includes("<img"), `the ${field} is not escaped`);
    assert.ok(html.includes("&quot;&gt;&lt;img src=x onerror=&#39;alert(1)&#39;&gt;&amp;"), `the ${field} is not shown as it was typed`);
  }
});

test("a subject cannot reverse its own text or carry a control character into a header", () => {
  const { subject, text } = composeMessage({ ...FIELDS, email: "a@b.co", subject: "Invoice \u202Egnp.exe\u2066 \u0085 due\u009F" });
  assert.equal(subject, "Portfolio: Invoice gnp.exe due");
  assert.equal(subjectLine(text), "Subject: Invoice gnp.exe due");
});

test("text that is not well-formed Unicode is repaired, not a crash", () => {
  const { html } = composeMessage({ ...FIELDS, subject: "bad \uD800 surrogate", email: "a@b.co" });
  assert.ok(html.includes("bad \uFFFD surrogate"));
});

const env: Env = {
  ASSETS: { fetch: async () => new Response() },
  CONTACT_LIMITER: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response() }) },
  RESEND_API_KEY: "key",
  EMAIL_FROM: "from@example.com",
  EMAIL_TO: "to@example.com",
};

test("the send posts one message to Resend with the sender as Reply-To", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  await sendContactEmail({ name: "Jane", email: "jane@example.com", subject: "Hi", message: "Hello" }, env, (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return Response.json({ id: "re_123" });
  }) as unknown as typeof fetch);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.url, RESEND_URL);
  const body = JSON.parse(String(calls[0]!.init.body));
  assert.deepEqual(body.to, ["to@example.com"]);
  assert.equal(body.reply_to, "jane@example.com");
  assert.equal(body.subject, "Portfolio: Hi");
  assert.ok(calls[0]!.init.signal, "the send waits for an answer without a limit");
});

test("a message sent twice reaches the inbox once", async () => {
  const values = { name: "Jane", email: "jane@example.com", subject: "Hi", message: "Hello" };
  const keys: (string | null)[] = [];
  const answer = (name: string) =>
    (async (_url: string, init: RequestInit) => {
      keys.push(new Headers(init.headers).get("Idempotency-Key"));
      return Response.json({ statusCode: 409, name }, { status: 409 });
    }) as unknown as typeof fetch;
  // Resend has it already, with the time of the first send in it.
  await sendContactEmail(values, env, answer("invalid_idempotent_request"));
  // The first send is still under way, and may yet fail.
  await assert.rejects(sendContactEmail(values, env, answer("concurrent_idempotent_requests")), EmailDeliveryError);
  await sendContactEmail({ ...values, message: "Hello again" }, env, answer("invalid_idempotent_request"));
  assert.match(keys[0]!, /^[0-9a-f]{64}$/);
  assert.equal(keys[1], keys[0], "the same message has the same key");
  assert.notEqual(keys[2], keys[0], "another message has another");
});

test("a refusal and an unreachable provider are both delivery errors", async () => {
  const values = { name: "Jane", email: "jane@example.com", subject: "Hi", message: "Hello" };
  await assert.rejects(sendContactEmail(values, env, (async () => new Response("no", { status: 403 })) as unknown as typeof fetch), EmailDeliveryError);
  await assert.rejects(
    sendContactEmail(values, env, (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch),
    EmailDeliveryError
  );
  await assert.rejects(
    sendContactEmail(values, env, (async () => {
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    }) as unknown as typeof fetch),
    /no answer within/
  );
});
