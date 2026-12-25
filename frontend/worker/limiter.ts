// Two limits, both counted exactly: five submissions per client per 15
// minutes, and fifty from every client together per day.
//
// Cloudflare's built-in rate-limiting binding counts per data centre and only
// over 10 or 60 seconds, so the windows live in a Durable Object instead: one
// small object per client address and one for everyone, each holding nothing
// but the times of its recent submissions. An alarm deletes them when the
// window has passed, so an address is kept no longer than the limit needs it.

import type { Env } from "./env.ts";

export interface Rule {
  limit: number;
  windowMs: number;
}

export const CLIENT: Rule = { limit: 5, windowMs: 15 * 60 * 1000 };
// Each address has its own five, so a sender with many addresses is stopped
// here instead: before the inbox fills, and under what a mail provider's free
// plan delivers in a day, so real messages keep arriving.
export const EVERYONE: Rule = { limit: 50, windowMs: 24 * 60 * 60 * 1000 };

// The name of the one object that counts every client together. A client's
// key starts with "v4:" or "v6:" or is "unknown", so it cannot collide.
const EVERYONE_KEY = "everyone";
const EVERYONE_PATH = "/everyone";
// What the Worker asks an object: the path says which rule the object keeps.
export const limiterUrl = (rule: Rule) => `https://limiter${rule === EVERYONE ? EVERYONE_PATH : "/client"}`;

export interface StorageLike {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(time: number): Promise<void>;
}

export interface Verdict {
  allowed: boolean;
  // Seconds until the oldest submission leaves the window, when refused.
  retryAfter?: number;
}

// Counts one submission against a rule, or refuses it.
const count = async (env: Env, name: string, rule: Rule) => {
  const stub = env.CONTACT_LIMITER.get(env.CONTACT_LIMITER.idFromName(name));
  return (await (await stub.fetch(new Request(limiterUrl(rule), { method: "POST" }))).json()) as Verdict;
};
export const countClient = (key: string, env: Env) => count(env, key, CLIENT);
export const countEveryone = (env: Env) => count(env, EVERYONE_KEY, EVERYONE);

// The Durable Object. Classic fetch-handler style rather than RPC, so it
// needs nothing from the Workers runtime and the tests can construct it.
export class ContactLimiter {
  private storage: StorageLike;
  private now: () => number;

  constructor(state: { storage: StorageLike }, _env?: unknown, now: () => number = Date.now) {
    this.storage = state.storage;
    this.now = now;
  }

  private async recent(windowMs: number): Promise<number[]> {
    const cutoff = this.now() - windowMs;
    return ((await this.storage.get<number[]>("hits")) ?? []).filter((time) => time > cutoff);
  }

  async fetch(request?: Request): Promise<Response> {
    const rule = request && new URL(request.url).pathname === EVERYONE_PATH ? EVERYONE : CLIENT;
    const hits = await this.recent(rule.windowMs);
    const now = this.now();
    if (hits.length >= rule.limit) {
      const verdict: Verdict = { allowed: false, retryAfter: Math.ceil((hits[0]! + rule.windowMs - now) / 1000) };
      return Response.json(verdict);
    }
    hits.push(now);
    await this.storage.put("hits", hits);
    // The alarm is given no request, so the window is kept beside the times.
    await this.storage.put("window", rule.windowMs);
    await this.storage.setAlarm(hits[0]! + rule.windowMs);
    const verdict: Verdict = { allowed: true };
    return Response.json(verdict);
  }

  async alarm(): Promise<void> {
    const windowMs = (await this.storage.get<number>("window")) ?? CLIENT.windowMs;
    const hits = await this.recent(windowMs);
    if (hits.length === 0) {
      await this.storage.deleteAll();
      return;
    }
    await this.storage.put("hits", hits);
    await this.storage.setAlarm(hits[0]! + windowMs);
  }
}

// The key a request is counted under. Cloudflare sets CF-Connecting-IP to the
// address it received the request from, so no proxy count has to be guessed.
// IPv6 clients usually hold a whole /56 or /64, so they are counted by their
// /56, or one client could cycle through addresses for fresh quota.
export function clientKey(request: Request): string {
  const ip = request.headers.get("CF-Connecting-IP")?.trim();
  if (!ip) return "unknown";
  if (!ip.includes(":")) return `v4:${ip}`;
  // An IPv4 address written as IPv6 is counted as the address it is. Read as
  // IPv6, every such address would fall into one /56 and share one quota.
  const mapped = ip.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (mapped) return `v4:${mapped[1]}`;
  const [head = "", tail = ""] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right].map((group) => group.padStart(4, "0"));
  return `v6:${groups.slice(0, 3).join(":")}:${groups[3]!.slice(0, 2)}`;
}
