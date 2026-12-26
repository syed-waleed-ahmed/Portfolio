// The two limits, their window and the key a client is counted under.
import test from "node:test";
import assert from "node:assert/strict";
import { CLIENT, clientKey, ContactLimiter, EVERYONE, limiterUrl, type StorageLike } from "../limiter.ts";

function memoryStorage() {
  const data = new Map<string, unknown>();
  const alarms: number[] = [];
  const storage: StorageLike = {
    get: async <T,>(key: string) => data.get(key) as T | undefined,
    put: async (key, value) => void data.set(key, value),
    deleteAll: async () => data.clear(),
    setAlarm: async (time) => void alarms.push(time),
  };
  return { storage, data, alarms };
}

test("the limiter allows five in the window, refuses the sixth, and frees a slot as the window moves", async () => {
  const { storage } = memoryStorage();
  let now = 1_000_000;
  const limiter = new ContactLimiter({ storage }, undefined, () => now);
  const verdict = async () => (await (await limiter.fetch()).json()) as { allowed: boolean; retryAfter?: number };
  for (let i = 0; i < CLIENT.limit; i++) {
    assert.equal((await verdict()).allowed, true, `submission ${i + 1}`);
    now += 1000;
  }
  const refused = await verdict();
  assert.equal(refused.allowed, false);
  assert.equal(refused.retryAfter, Math.ceil((CLIENT.windowMs - CLIENT.limit * 1000) / 1000));
  now = 1_000_000 + CLIENT.windowMs + 1;
  assert.equal((await verdict()).allowed, true, "the oldest submission has left the window");
});

test("the object for everyone allows fifty in a day, and its alarm keeps the day's window", async () => {
  const { storage, data, alarms } = memoryStorage();
  let now = 0;
  const limiter = new ContactLimiter({ storage }, undefined, () => now);
  const verdict = async () => (await (await limiter.fetch(new Request(limiterUrl(EVERYONE), { method: "POST" }))).json()) as { allowed: boolean; retryAfter?: number };
  assert.ok(EVERYONE.limit > CLIENT.limit && EVERYONE.windowMs > CLIENT.windowMs);
  for (let i = 0; i < EVERYONE.limit; i++) {
    assert.equal((await verdict()).allowed, true, `message ${i + 1}`);
    now += 60_000;
  }
  const refused = await verdict();
  assert.equal(refused.allowed, false);
  assert.equal(refused.retryAfter, Math.ceil((EVERYONE.windowMs - EVERYONE.limit * 60_000) / 1000));
  assert.equal(alarms.at(-1), EVERYONE.windowMs, "the alarm waits for the day, not for a client's quarter hour");
  // An hour in, well past a client's window, the alarm must keep the times.
  await limiter.alarm();
  assert.equal((data.get("hits") as number[]).length, EVERYONE.limit);
  now = EVERYONE.windowMs + EVERYONE.limit * 60_000;
  await limiter.alarm();
  assert.equal(data.size, 0);
});

test("the alarm deletes everything once the window has passed", async () => {
  const { storage, data, alarms } = memoryStorage();
  let now = 0;
  const limiter = new ContactLimiter({ storage }, undefined, () => now);
  await limiter.fetch();
  assert.deepEqual(alarms, [CLIENT.windowMs]);
  // At the very moment it was set for, or it would set itself again for the same one.
  now = CLIENT.windowMs;
  await limiter.alarm();
  assert.equal(data.size, 0, "no submission times are kept after the window");
  assert.equal(alarms.length, 1);
});

test("clients are keyed by IPv4 address and by IPv6 /56", () => {
  const key = (ip?: string) => clientKey(new Request("https://x/", { headers: ip ? { "CF-Connecting-IP": ip } : {} }));
  assert.equal(key("198.51.100.4"), "v4:198.51.100.4");
  assert.equal(key("2001:db8:abcd:12ff::1"), key("2001:db8:abcd:12aa:ffff::9"), "one /56 is one client");
  assert.notEqual(key("2001:db8:abcd:12ff::1"), key("2001:db8:abcd:13ff::1"));
  assert.equal(key("2001:db8:abcd:12ff::1"), "v6:2001:0db8:abcd:12");
  assert.equal(key("::ffff:198.51.100.4"), "v4:198.51.100.4", "an IPv4 address written as IPv6 keeps its own quota");
  assert.notEqual(key("::ffff:198.51.100.4"), key("::ffff:198.51.100.5"));
  assert.equal(key(), "unknown");
});
