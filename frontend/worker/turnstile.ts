// Checks a Turnstile token with Cloudflare. A token is good for one check and
// five minutes, and only for the widget whose secret this Worker holds.
import { TURNSTILE_ACTION } from "../src/shared/contact.ts";
import type { Env } from "./env.ts";

export const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 10_000;

// Cloudflare could not be asked, or did not answer as expected. Nothing is
// sent then: without the check the form would be open to scripts again.
export class TurnstileUnavailable extends Error {
  constructor(reason: string) {
    super(`Turnstile check unavailable: ${reason}`);
    this.name = "TurnstileUnavailable";
  }
}

interface Outcome {
  success?: boolean;
  hostname?: string;
  action?: string;
  metadata?: { result_with_testing_key?: boolean };
}

const LOCAL = new Set(["localhost", "127.0.0.1"]);

export async function verifyTurnstile(token: string, request: Request, env: Env): Promise<boolean> {
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET_KEY ?? "");
  body.append("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.append("remoteip", ip);

  let response: Response;
  try {
    response = await fetch(SITEVERIFY, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw new TurnstileUnavailable(error instanceof Error ? error.name : "fetch failed");
  }
  if (!response.ok) throw new TurnstileUnavailable(`siteverify answered ${response.status}`);
  const outcome = (await response.json().catch(() => null)) as Outcome | null;
  if (!outcome) throw new TurnstileUnavailable("siteverify answered something other than JSON");

  // Cloudflare's test keys pass any token and name example.com, with no
  // action. That is right for a local run against `wrangler dev` and never
  // for the site itself.
  const host = new URL(request.url).hostname;
  if (outcome.metadata?.result_with_testing_key) return outcome.success === true && LOCAL.has(host);
  // The token must also come from this site's page and this form, so one
  // earned on another page that uses the same widget is refused.
  return outcome.success === true && outcome.hostname === host && outcome.action === TURNSTILE_ACTION;
}
