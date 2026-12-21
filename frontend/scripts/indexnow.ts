// Tells the search engines that share IndexNow (Bing, Yandex, Seznam, Naver,
// Yep) which pages a deploy changed, so they recrawl those pages instead of
// waiting to read the sitemap again. Google does not take part; it goes by
// each page's lastmod in the sitemap. The deploy workflow runs it after
// verify-deploy.mjs, with the sitemap the site served before the deploy:
//
//   node scripts/indexnow.ts https://www.syedwaleedahmed.me <earlier sitemap.xml>
//
// A page is sent when it is new, when its lastmod moved, or when it left the
// sitemap (its address now redirects). With no earlier sitemap, or with
// --all, every page is sent. The key is both the name and the content of the
// one file in public/ that IndexNow fetches to confirm the sender owns the
// host; renaming or deleting it makes every submission fail with a 403.
//
// Node built-ins only. It reads dist/, so it needs a build.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const ENDPOINT = "https://api.indexnow.org/indexnow";
const KEY_FILE = /^[0-9a-f]{32}\.txt$/;

/** Each page in a sitemap, by address, with its lastmod ("" when it has none). */
export function sitemapEntries(xml: string): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [, block = ""] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
    if (loc) entries.set(loc, block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.trim() ?? "");
  }
  return entries;
}

/**
 * The addresses on `host` to submit: every page when the earlier sitemap
 * lists none, otherwise the pages that are new or whose lastmod moved, then
 * the ones that left the sitemap. IndexNow refuses a whole request that names
 * an address on another host, so those are dropped.
 */
export function changedUrls(previousXml: string, currentXml: string, host: string): string[] {
  const before = sitemapEntries(previousXml);
  const after = sitemapEntries(currentXml);
  const urls =
    before.size === 0
      ? [...after.keys()]
      : [
          ...[...after].filter(([loc, lastmod]) => before.get(loc) !== lastmod).map(([loc]) => loc),
          ...[...before.keys()].filter((loc) => !after.has(loc)),
        ];
  return urls.filter((loc) => URL.canParse(loc) && new URL(loc).host === host);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const all = args.includes("--all");
  const [originArg = "", previousPath] = args.filter((arg) => arg !== "--all");
  const origin = originArg.replace(/\/$/, "");
  if (!/^https:\/\//.test(origin)) {
    console.error("Usage: node scripts/indexnow.ts <https origin> [earlier sitemap.xml] [--all]");
    process.exit(2);
  }

  const dist = path.join(import.meta.dirname, "..", "dist");
  const sitemap = path.join(dist, "sitemap.xml");
  if (!existsSync(sitemap)) {
    console.error("indexnow: frontend/dist/sitemap.xml is missing. Run npm run build first.");
    process.exit(2);
  }
  const keys = readdirSync(dist).filter(
    (name) => KEY_FILE.test(name) && readFileSync(path.join(dist, name), "utf8").trim() === name.slice(0, -4),
  );
  if (keys.length !== 1) {
    console.error(`indexnow: expected one key file (32 hex characters, .txt, holding its own name) in public/, found ${keys.length}.`);
    process.exit(1);
  }
  const key = keys[0]!.slice(0, -4);
  const keyLocation = `${origin}/${key}.txt`;

  // IndexNow checks the key against the live host, so a build that is not
  // live yet, or a host that lost the file, would be refused anyway.
  const live = await fetch(keyLocation);
  if (!live.ok || (await live.text()).trim() !== key) {
    console.error(`indexnow: ${keyLocation} answered ${live.status} without the key; a submission would be refused.`);
    process.exit(1);
  }

  const host = new URL(origin).host;
  const previous = !all && previousPath && existsSync(previousPath) ? readFileSync(previousPath, "utf8") : "";
  const urls = changedUrls(previous, readFileSync(sitemap, "utf8"), host);
  if (urls.length === 0) {
    console.log("indexnow: no page changed since the last deploy; nothing to send.");
    return;
  }

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, keyLocation, urlList: urls }),
  });
  // 200: received. 202: received, the key is still being checked.
  if (response.status !== 200 && response.status !== 202) {
    const detail = (await response.text()).slice(0, 300);
    console.error(`indexnow: ${ENDPOINT} answered ${response.status}${detail ? `: ${detail}` : ""}`);
    process.exit(1);
  }
  console.log(`indexnow: sent ${urls.length} page(s), answered ${response.status}:`);
  for (const url of urls) console.log(`  ${url}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) await main();
