// What scripts/verify-deploy.mjs says of a site after a deploy. The workflow
// takes a version back on its word, so it must see what is broken and leave
// alone what is not. It runs here as the workflow runs it, on a small build of
// its own, against a server that answers as Cloudflare does but for one thing.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type OutgoingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPTS = fileURLToPath(new URL("../scripts/", import.meta.url));
const LONG = "public, max-age=31536000, immutable";
const SHORT = "public, max-age=0, must-revalidate";
const HSTS = "max-age=31536000; includeSubDomains";
const HOME = '<script type="module" src="/assets/index-abc123.js"></script>';
const NOT_FOUND = "<title>No such page</title>";
const FILM = "0".repeat(500);

const BUILD = {
  "wrangler.jsonc": '{ "routes": [{ "pattern": "www.example.com", "custom_domain": true }] }',
  "dist/index.html": HOME,
  "dist/404.html": NOT_FOUND,
  "dist/_headers": `/*\n  X-Frame-Options: DENY\n  Strict-Transport-Security: ${HSTS}\n\n/assets/*\n  Cache-Control: ${LONG}\n`,
  "dist/_redirects": "/work/one /work/one/ 301\n",
  "dist/sitemap.xml": "<loc>https://www.example.com/</loc>\n<loc>https://www.example.com/work/one/</loc>\n",
  "dist/assets/index-abc123.js": "entry",
  "dist/assets/one-abc123.js": "page",
  "dist/assets/one-abc123.webm": FILM,
};

let root = "";
before(() => {
  root = mkdtempSync(join(tmpdir(), "verify-deploy-"));
  for (const [file, text] of Object.entries(BUILD)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  mkdirSync(join(root, "scripts"));
  for (const script of ["verify-deploy.mjs", "host-files.mjs"]) copyFileSync(join(SCRIPTS, script), join(root, "scripts", script));
});
after(() => rmSync(root, { recursive: true, force: true }));

interface Answer {
  status: number;
  headers?: OutgoingHttpHeaders;
  body?: string;
}

const PAGE = { "X-Frame-Options": "DENY", "Strict-Transport-Security": HSTS, "Cache-Control": SHORT };
const HEALTH = { status: "ok", mailer: "configured", turnstile: "configured" };

function healthy(path: string, range: boolean): Answer {
  if (path === "/" || path === "/work/one/") return { status: 200, headers: PAGE, body: HOME };
  if (path === "/work/one") return { status: 301, headers: { ...PAGE, Location: "/work/one/" } };
  if (path === "/api/health") return { status: 200, headers: { "Strict-Transport-Security": HSTS }, body: JSON.stringify(HEALTH) };
  if (path.endsWith("-abc123.webm") && range) return { status: 206, headers: { ...PAGE, "Content-Range": "bytes 0-99/500" }, body: FILM.slice(0, 100) };
  if (path.endsWith("-abc123.js")) return { status: 200, headers: { ...PAGE, "Cache-Control": LONG }, body: "script" };
  return { status: 404, headers: PAGE, body: NOT_FOUND };
}

// The script's exit code and what it printed. A path in `broken` gets that
// answer in place of the healthy one; "drop" closes the connection, once.
async function verify(broken: Record<string, Partial<Answer> | "drop"> = {}, seconds = 0) {
  const dropped = new Set<string>();
  const server = createServer((request, response) => {
    const path = request.url ?? "";
    const other = broken[path];
    if (other === "drop" && !dropped.has(path)) {
      dropped.add(path);
      request.socket.destroy();
      return;
    }
    const answer = { ...healthy(path, Boolean(request.headers.range)), ...(typeof other === "object" && other) };
    response.writeHead(answer.status, answer.headers).end(answer.body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    return await new Promise<{ code: number; output: string }>((resolve) => {
      execFile(process.execPath, [join(root, "scripts/verify-deploy.mjs"), origin, String(seconds)], (error, stdout, stderr) => {
        resolve({ code: error ? Number(error.code) : 0, output: stdout + stderr });
      });
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("a site that serves the build as it should passes", async () => {
  const { code, output } = await verify();
  assert.equal(code, 0, output);
  assert.match(output, /serves \/assets\/index-abc123\.js and all 2 scripts/);
});

test("each thing that can be wrong with a deploy fails it, by name", async () => {
  const cases: [string, Record<string, Partial<Answer>>, RegExp][] = [
    ["another build", { "/": { body: HOME.replace("abc123", "old456") } }, /serving another build/],
    ["a script not there yet", { "/assets/one-abc123.js": { status: 404 } }, /one-abc123\.js, in this build, answered 404/],
    ["a header gone", { "/": { headers: { "Strict-Transport-Security": HSTS } } }, /x-frame-options is null/],
    ["an unknown path that is a page", { "/verify-deploy-no-such-page": { status: 200 } }, /unknown path answered 200/],
    ["a missing file kept for a year", { "/assets/verify-deploy-no-such-file.js": { headers: { ...PAGE, "Cache-Control": LONG } } }, /is cached/],
    ["a page that fails", { "/work/one/": { status: 500 } }, /\/work\/one\/, in the sitemap, answered 500/],
    ["a temporary redirect", { "/work/one": { status: 307, headers: { Location: "/work/one/" } } }, /expected a permanent redirect/],
    ["the mail's secrets gone", { "/api/health": { body: JSON.stringify({ ...HEALTH, mailer: "missing" }) } }, /mail secrets missing/],
    ["Turnstile's secret gone", { "/api/health": { body: JSON.stringify({ ...HEALTH, turnstile: "missing" }) } }, /Turnstile secret missing/],
    ["the API down", { "/api/health": { status: 500 } }, /\/api\/health answered 500/],
    ["a film sent whole", { "/assets/one-abc123.webm": { status: 200, headers: { ...PAGE, "Cache-Control": LONG } } }, /expected 206/],
  ];
  await Promise.all(
    cases.map(async ([name, broken, says]) => {
      const { code, output } = await verify(broken);
      assert.equal(code, 1, `${name}: ${output}`);
      assert.match(output, says, name);
      assert.match(output, /failed 1 check/, `${name} is reported as more than one problem: ${output}`);
    })
  );
});

// Not a reason to take a good version back.
test("a connection that breaks once is asked for again", async () => {
  const { code, output } = await verify({ "/work/one/": "drop" }, 1);
  assert.equal(code, 0, output);
});

test("a site that cannot be reached fails, and says so", async () => {
  const { code, output } = await verify({ "/api/health": "drop" });
  assert.equal(code, 1, output);
  assert.match(output, /checkApi got no answer/);
});
