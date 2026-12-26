// Prerenders every page into dist/, the last step of `npm run build`.
//
// The client build (dist/) and the SSR build of src/entry-server.tsx
// (dist-server/) run first. Each page in the route table gets its own HTML
// file: the template from dist/index.html with that page's <head> and markup
// in place of the two placeholders. The sitemap is written from the same list,
// and dist-server/ is removed.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = new URL("../dist/", import.meta.url);
const SERVER = new URL("../dist-server/", import.meta.url);
const HEAD = "<!--app-head-->";
const ROOT = "<!--app-html-->";

const LANG = '<html lang="en">';

const { pages, PERSON, SITE, RETIRED } = await import(new URL("entry-server.js", SERVER).href);
const built = await readFile(new URL("index.html", DIST), "utf8");
const [STYLES] = built.match(/<link rel="stylesheet"[^>]*>/) ?? ["The stylesheet"];
for (const marker of [LANG, HEAD, ROOT, STYLES]) {
  if (!built.includes(marker)) throw new Error(`prerender: ${marker} is missing from dist/index.html`);
}
// Vite puts the stylesheet last in the head. There Chromium has decided whether
// the page takes part in a transition from the one before it (base.css) without
// having read that it does, so it goes ahead of the page's head and its scripts.
const template = built.replace(STYLES, "").replace(HEAD, `${STYLES}\n    ${HEAD}`);

// Each page's own chunk and what it imports, as modulepreload links, minus
// what the entry already loads. Without them the browser would find the
// page's chunk only once the entry had run.
const MANIFEST = new URL(".vite/manifest.json", DIST);
const manifest = JSON.parse(await readFile(MANIFEST, "utf8"));
const entryKey = Object.keys(manifest).find((key) => manifest[key].isEntry);
const chunksOf = (key, seen = new Set()) => {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const child of manifest[key]?.imports ?? []) chunksOf(child, seen);
  return seen;
};
const loadedByEntry = new Set([...chunksOf(entryKey)].map((key) => manifest[key].file));
const preloadsFor = (modules) => {
  for (const module of modules) if (!manifest[module]) throw new Error(`prerender: ${module} is not in the client manifest`);
  return [...new Set(modules.flatMap((module) => [...chunksOf(module)]))]
    .map((key) => manifest[key].file)
    .filter((file) => !loadedByEntry.has(file))
    .map((file) => `\n    <link rel="modulepreload" crossorigin href="/${file}" />`)
    .join("");
};

// "/" and "/work/x/" are directories served by their index.html; "/404"
// becomes 404.html, which the Worker serves for unknown paths.
const fileFor = (path) => (path.endsWith("/") ? `${path}index.html` : `${path}.html`).slice(1);

for (const page of pages) {
  const file = new URL(fileFor(page.path), DIST);
  await mkdir(dirname(fileURLToPath(file)), { recursive: true });
  // Function replacements, so a "$" in the markup is inserted as written.
  await writeFile(
    file,
    template
      .replace(LANG, `<html lang="${page.locale}">`)
      .replace(HEAD, () => page.head + preloadsFor(page.modules))
      .replace(ROOT, () => page.html)
  );
}

// A directory page asked for without its trailing slash gets a permanent
// redirect. The host's own redirect for it is a 307, which search engines
// treat as temporary. A retired address gets one to where it leads now, with
// and without its slash: the host matches a rule against the exact path.
const redirects = [
  ...pages
    .map((page) => page.path)
    .filter((path) => path !== "/" && path.endsWith("/"))
    .map((path) => `${path.slice(0, -1)} ${path} 301`),
  ...Object.entries(RETIRED).flatMap(([from, to]) => [`${from.slice(0, -1)} ${to} 301`, `${from} ${to} 301`]),
];
await writeFile(new URL("_redirects", DIST), `${redirects.join("\n")}\n`);

// Each page's lastmod is the day its own content last changed (metaFor in
// meta.ts), so a search engine recrawls the case study that changed rather
// than all of them. Its languages are the ones its head names (src/head.ts).
const urls = pages
  .filter((page) => page.indexable)
  .map(({ path, updated, alternates }) => {
    const languages = [...alternates, { locale: "x-default", path: alternates[0].path }]
      .map((other) => `    <xhtml:link rel="alternate" hreflang="${other.locale}" href="${SITE.url}${other.path}" />\n`)
      .join("");
    return `  <url>\n    <loc>${SITE.url}${path}</loc>\n    <lastmod>${updated}</lastmod>\n${languages}  </url>`;
  });
await writeFile(
  new URL("sitemap.xml", DIST),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`
);

// RFC 9116. Expires is required and must not be more than a year away, so it
// is set from the build: every deploy moves it forward.
const expires = new Date(Date.now() + 364 * 24 * 60 * 60 * 1000).toISOString().replace(/\.\d+Z$/, "Z");
await mkdir(new URL(".well-known/", DIST), { recursive: true });
await writeFile(
  new URL(".well-known/security.txt", DIST),
  [
    `Contact: ${SITE.repository}/security/advisories/new`,
    `Contact: mailto:${PERSON.email}`,
    `Expires: ${expires}`,
    "Preferred-Languages: en, it",
    `Canonical: ${SITE.url}/.well-known/security.txt`,
    `Policy: ${SITE.repository}/blob/main/SECURITY.md`,
    "",
  ].join("\n")
);

await rm(SERVER, { recursive: true, force: true });
await rm(new URL(".vite/", DIST), { recursive: true, force: true });
console.log(`prerender: wrote ${pages.length} pages, ${redirects.length} redirects, a sitemap of ${urls.length} URLs and security.txt`);
