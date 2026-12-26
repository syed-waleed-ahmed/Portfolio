// The demo videos, served in the byte ranges a player asks for.
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../index.ts";
import type { Env } from "../env.ts";

const FILE = "0123456789";
const VIDEO = "https://www.syedwaleedahmed.me/assets/demo-abc123.webm";

// Answers as Cloudflare's asset server does: the whole file, whatever part was
// asked for, under the headers public/_headers gives it.
const env = (answer?: () => Response): Env => ({
  ASSETS: {
    fetch: async (request) =>
      answer?.() ??
      new Response(request.method === "HEAD" ? null : FILE, {
        headers: { "Content-Type": "video/webm", "Content-Length": String(FILE.length), ETag: '"v1"', "Cache-Control": "public, max-age=31536000, immutable" },
      }),
  },
  CONTACT_LIMITER: { idFromName: (name) => name, get: () => ({ fetch: async () => new Response() }) },
});
const ask = (headers: Record<string, string> = {}, method = "GET") => worker.fetch(new Request(VIDEO, { method, headers }), env());

test("a range of a video is answered with that part of it and a 206", async () => {
  for (const [range, body, contentRange] of [
    ["bytes=0-1", "01", "bytes 0-1/10"],
    ["bytes=4-", "456789", "bytes 4-9/10"],
    ["bytes=8-99", "89", "bytes 8-9/10"],
    ["bytes=-3", "789", "bytes 7-9/10"],
    ["bytes=-99", FILE, "bytes 0-9/10"],
  ] as const) {
    const response = await ask({ Range: range });
    assert.equal(response.status, 206, range);
    assert.equal(response.headers.get("Content-Range"), contentRange, range);
    assert.equal(await response.text(), body, range);
    // The file's own headers stay on the part.
    assert.equal(response.headers.get("Content-Type"), "video/webm");
    assert.match(response.headers.get("Cache-Control") ?? "", /immutable/);
  }
});

test("without a range, or with one it does not support, the whole video is sent and ranges are offered", async () => {
  for (const headers of [{}, { Range: "bytes=0-1,4-5" }, { Range: "bytes=5-2" }, { Range: "items=0-1" }, { Range: "bytes=-" }, { Range: "bytes=0-1", "If-Range": '"v0"' }] as Record<string, string>[]) {
    const response = await ask(headers);
    assert.equal(response.status, 200, JSON.stringify(headers));
    assert.equal(response.headers.get("Accept-Ranges"), "bytes");
    assert.equal(await response.text(), FILE);
  }
  assert.equal((await ask({ Range: "bytes=0-1", "If-Range": '"v1"' })).status, 206);
  assert.equal((await ask({ Range: "bytes=0-1" }, "HEAD")).status, 200);
});

test("a range past the end is refused with the video's size, and no browser keeps the refusal", async () => {
  const response = await ask({ Range: "bytes=10-" });
  assert.equal(response.status, 416);
  assert.equal(response.headers.get("Content-Range"), "bytes */10");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("a missing video, or one the browser already holds, is passed on as it is", async () => {
  for (const status of [404, 304]) {
    const response = await worker.fetch(new Request(VIDEO, { headers: { Range: "bytes=0-1" } }), env(() => new Response(null, { status })));
    assert.equal(response.status, status);
    assert.equal(response.headers.get("Content-Range"), null);
  }
});
