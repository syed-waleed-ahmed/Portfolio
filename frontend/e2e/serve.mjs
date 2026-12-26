// Serves the built site the way Cloudflare does, for the browser tests.
//
// `vite preview` ignores public/_headers, so a CSP that blocks a script or a
// stylesheet looks fine there and breaks only in production. This server
// sends the "/*" block of dist/_headers with every response, so the suite
// runs under the policy visitors get. Like Cloudflare it applies
// dist/_redirects, serves a directory's index.html, and answers unknown paths
// with 404.html and a 404. It answers a byte range of a video, as
// worker/media.ts does. The contact API is not served here: the tests answer it
// themselves. Node built-ins only.
import { createServer } from "node:http";
import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { readHeaderRules, readRedirectRules } from "../scripts/host-files.mjs";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const PORT = Number(process.env.PORT) || 4174;

if (!existsSync(join(DIST, "index.html"))) {
  console.error("e2e/serve.mjs: frontend/dist is missing. Run npm run build first.");
  process.exit(1);
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

const HEADERS = Object.fromEntries(readHeaderRules(join(DIST, "_headers")).find(({ pattern }) => pattern === "/*").headers);
// Playwright's WebKit upgrades http://127.0.0.1 to https under this directive
// and then cannot load anything, so a WebKit run can ask for it to be dropped.
const CSP = "content-security-policy";
if (process.env.E2E_NO_UPGRADE) HEADERS[CSP] = HEADERS[CSP].replace(/;\s*upgrade-insecure-requests/, "");

const REDIRECTS = new Map(readRedirectRules(join(DIST, "_redirects")).map((rule) => [rule.from, rule]));

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");

  // The host answers a redirect rule before it looks for a file.
  const redirect = REDIRECTS.get(pathname);
  if (redirect) {
    res.writeHead(redirect.status, { ...HEADERS, Location: redirect.to });
    res.end();
    return;
  }

  let file = normalize(join(DIST, decodeURIComponent(pathname)));

  // Any other directory without its trailing slash is sent to it as well.
  if (file.startsWith(DIST) && existsSync(file) && statSync(file).isDirectory()) {
    if (!pathname.endsWith("/")) {
      res.writeHead(301, { ...HEADERS, Location: `${pathname}/` });
      res.end();
      return;
    }
    file = join(file, "index.html");
  }

  let status = 200;
  let body;
  try {
    // normalize() resolves "..", so a path that leaves dist/ is refused.
    if (!file.startsWith(DIST)) throw new Error("outside dist");
    body = await readFile(file);
  } catch {
    status = 404;
    file = join(DIST, pathname.startsWith("/it/") ? "it/404.html" : "404.html");
    body = await readFile(file);
  }

  const headers = { ...HEADERS, "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" };
  // Players ask for "bytes=0-" and "bytes=100-199", never for a last part.
  const range = extname(file) === ".webm" && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  if (range) {
    const start = Number(range[1]);
    const end = Math.min(range[2] ? Number(range[2]) : Infinity, body.length - 1);
    res.writeHead(206, { ...headers, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${body.length}` });
    res.end(body.subarray(start, end + 1));
    return;
  }

  res.writeHead(status, headers);
  res.end(body);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`e2e/serve.mjs: serving frontend/dist with its headers on http://127.0.0.1:${PORT}`);
});
