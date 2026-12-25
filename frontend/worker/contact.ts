// POST /api/contact. The order is deliberate: a body that cannot be parsed or
// does not validate is refused before it costs the sender any quota, so a
// visitor correcting a typo is never locked out; then the Turnstile check, so
// a script without a person behind it costs no one any quota either; then the
// client's rate limit, then the honeypot, then the day's cap for everyone,
// then the send.
import {
  CONTACT_ENDPOINT,
  HONEYPOT,
  TURNSTILE_FIELD,
  TURNSTILE_MAX_TOKEN,
  validateContact,
  type ContactValues,
} from "../src/shared/contact.ts";
import { answerWithJson, answerWithPage } from "./answers.ts";
import { mailerConfigured, turnstileConfigured, type Env } from "./env.ts";
import { clientKey, countClient, countEveryone, type Verdict } from "./limiter.ts";
import { EmailDeliveryError, sendContactEmail } from "./mailer.ts";
import { verifyTurnstile } from "./turnstile.ts";

// Room for the longest message the fields allow, however it arrives: 5,400
// characters in all, and a form post writes a character outside Latin as up
// to nine bytes.
export const MAX_BODY_BYTES = 64 * 1024;

export interface Deps {
  // Whether Cloudflare vouches for the Turnstile token; throws if it cannot say.
  verify(token: string, request: Request, env: Env): Promise<boolean>;
  // The client's own quota, by its key.
  limit(key: string, env: Env): Promise<Verdict>;
  // The cap on what every client together may send in a day.
  cap(env: Env): Promise<Verdict>;
  send(values: ContactValues, env: Env): Promise<void>;
  log(event: Record<string, unknown>): void;
}

const defaultDeps: Deps = {
  verify: verifyTurnstile,
  limit: countClient,
  cap: countEveryone,
  send: (values, env) => sendContactEmail(values, env),
  // Structured, and never with what the visitor typed: the logs hold events,
  // not messages or addresses.
  log: (event) => console.log(JSON.stringify(event)),
};

// The body as text, or null once it passes the cap. Read a piece at a time,
// so a sender that declares no length cannot make the Worker hold more than
// the cap before it is refused.
async function readBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

// A post with no token came from a page without its script, or from a script
// that is not the page; either way the visitor is told what the form needs.
const NEEDS_SCRIPT = "This form needs JavaScript, which it uses to check that a person, not a bot, is sending it.";
const CHECK_FAILED = "The check that a person, not a bot, is sending this did not pass. Reload the page and try again.";
const NOT_CONFIGURED = "The contact form is not configured right now.";
const NOT_AVAILABLE = "The contact form is not available right now.";

const nameOf = (error: unknown) => (error instanceof Error ? error.name : "unknown");

export async function handleContact(request: Request, env: Env, deps: Deps = defaultDeps): Promise<Response> {
  const type = (request.headers.get("Content-Type") ?? "").split(";")[0]!.trim().toLowerCase();
  const isForm = type === "application/x-www-form-urlencoded";
  // Without JavaScript the form posts itself, and the visitor gets a page back
  // instead of JSON. Such a post has no Turnstile token, so the page says the
  // form needs JavaScript and gives the address.
  const answer = isForm ? answerWithPage : answerWithJson;
  const refuse = (status: number, error: string, headers?: Record<string, string>) => answer(status, { ok: false, error }, headers);

  if (request.method !== "POST") return answerWithJson(405, { ok: false, error: "Use POST." }, { Allow: "POST" });

  // A browser names the page a POST came from. The form is on this origin,
  // so a submission from any other site is refused.
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return refuse(403, "Submissions are accepted from this site only.");

  if (type !== "application/json" && !isForm) return refuse(415, "Send JSON or a form.");

  const raw = await readBody(request);
  if (raw === null) return refuse(413, "The message is too large.");

  let body: unknown;
  if (isForm) {
    body = Object.fromEntries(new URLSearchParams(raw));
  } else {
    try {
      body = JSON.parse(raw);
    } catch {
      return refuse(400, "The request body is not valid JSON.");
    }
  }

  const result = validateContact(body);
  if (!result.ok) return answer(400, { ok: false, error: result.error, field: result.field });

  // Without the secret no token can be checked, and an unchecked form is
  // open to scripts, so nothing is sent.
  if (!turnstileConfigured(env)) {
    deps.log({ event: "contact.not_configured", missing: "turnstile" });
    return refuse(503, NOT_CONFIGURED);
  }
  const token = (body as Record<string, unknown>)[TURNSTILE_FIELD];
  if (typeof token !== "string" || !token || token.length > TURNSTILE_MAX_TOKEN) {
    deps.log({ event: "contact.turnstile_missing" });
    return refuse(403, isForm ? NEEDS_SCRIPT : CHECK_FAILED);
  }
  // If Cloudflare cannot answer, nothing is sent, as with the limiter below.
  let person: boolean;
  try {
    person = await deps.verify(token, request, env);
  } catch (error) {
    deps.log({ event: "contact.turnstile_error", reason: nameOf(error) });
    return refuse(503, NOT_AVAILABLE);
  }
  if (!person) {
    deps.log({ event: "contact.turnstile_failed" });
    return refuse(403, CHECK_FAILED);
  }

  // If the limiter cannot answer, nothing is sent: without it the form would
  // be an open relay into one inbox.
  let verdict: Verdict;
  try {
    verdict = await deps.limit(clientKey(request), env);
  } catch (error) {
    deps.log({ event: "contact.limiter_error", reason: nameOf(error) });
    return refuse(503, NOT_AVAILABLE);
  }
  if (!verdict.allowed) {
    deps.log({ event: "contact.rate_limited" });
    return refuse(429, "Too many messages from this network. Please try again in 15 minutes.", { "Retry-After": String(verdict.retryAfter ?? 900) });
  }

  // Filled only by bots that complete every input. The answer is the one a
  // real send gets, so a bot learns nothing, and nothing is sent. The form
  // sends a string, so any other value there is not the form's either.
  const trap = (body as Record<string, unknown>)[HONEYPOT];
  if (typeof trap === "string" ? trap.trim() !== "" : trap != null) {
    deps.log({ event: "contact.honeypot" });
    return answer(200, { ok: true });
  }

  if (!mailerConfigured(env)) {
    deps.log({ event: "contact.not_configured" });
    return refuse(503, NOT_CONFIGURED);
  }

  // Counted last, so only a message that is about to be sent uses the day's
  // allowance. Like the client's limit, no answer means no send.
  let capped: Verdict;
  try {
    capped = await deps.cap(env);
  } catch (error) {
    deps.log({ event: "contact.limiter_error", reason: nameOf(error) });
    return refuse(503, NOT_AVAILABLE);
  }
  if (!capped.allowed) {
    deps.log({ event: "contact.capped" });
    return refuse(503, "The contact form has taken all the messages it accepts in a day.", { "Retry-After": String(capped.retryAfter ?? 3600) });
  }

  try {
    await deps.send(result.values, env);
  } catch (error) {
    if (error instanceof EmailDeliveryError) {
      deps.log({ event: "contact.delivery_failed", reason: error.message, status: error.status });
      return refuse(502, "The message could not be delivered right now.");
    }
    deps.log({ event: "contact.error", reason: nameOf(error) });
    return refuse(500, "Something went wrong on the server.");
  }
  deps.log({ event: "contact.sent" });
  return answer(200, { ok: true });
}

export const isContactRequest = (url: URL) => url.pathname === CONTACT_ENDPOINT;
