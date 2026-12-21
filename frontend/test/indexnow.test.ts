// Which pages a deploy reports to IndexNow (scripts/indexnow.ts).
//   npm test
import test from "node:test";
import assert from "node:assert/strict";
import { changedUrls, sitemapEntries } from "../scripts/indexnow.ts";

const HOST = "www.syedwaleedahmed.me";
const sitemap = (pages: Record<string, string>) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.entries(pages)
    .map(([loc, lastmod]) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`)
    .join("\n")}\n</urlset>\n`;

const HOME = `https://${HOST}/`;
const RAG = `https://${HOST}/work/self-correcting-rag/`;
const JUDGE = `https://${HOST}/work/llm-as-judge/`;

test("a sitemap is read as address and lastmod", () => {
  assert.deepEqual(
    [...sitemapEntries(sitemap({ [HOME]: "2026-12-20", [RAG]: "2026-12-19" }))],
    [
      [HOME, "2026-12-20"],
      [RAG, "2026-12-19"],
    ],
  );
});

test("with no earlier sitemap every page is sent", () => {
  assert.deepEqual(changedUrls("", sitemap({ [HOME]: "2026-12-20", [RAG]: "2026-12-19" }), HOST), [HOME, RAG]);
});

test("only new pages, moved lastmods and removed pages are sent", () => {
  const before = sitemap({ [HOME]: "2026-12-19", [RAG]: "2026-12-19", [JUDGE]: "2026-12-19" });
  const after = sitemap({ [HOME]: "2026-12-21", [RAG]: "2026-12-19", "https://www.syedwaleedahmed.me/work/new/": "2026-12-21" });
  assert.deepEqual(changedUrls(before, after, HOST), [HOME, "https://www.syedwaleedahmed.me/work/new/", JUDGE]);
});

test("an unchanged sitemap sends nothing", () => {
  const same = sitemap({ [HOME]: "2026-12-20", [RAG]: "2026-12-19" });
  assert.deepEqual(changedUrls(same, same, HOST), []);
});

test("addresses on another host are never sent", () => {
  const before = sitemap({ "https://syedwaleedahmed.me/": "2026-12-01" });
  assert.deepEqual(changedUrls(before, sitemap({ [HOME]: "2026-12-20" }), HOST), [HOME]);
});
