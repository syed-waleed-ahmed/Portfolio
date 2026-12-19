// Content and logic tests, on Node's own runner with no dependencies:
//   npm test
// Node strips the types, so these import the same modules the site renders.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { experience, education } from "../src/content/experience.ts";
import { projects } from "../src/content/projects.ts";
import { PERSON, SITE } from "../src/content/site.ts";
import { familiarSkills, shownSkills } from "../src/content/skills.ts";
import { renderHead } from "../src/head.ts";
import { matchRoute, metaFor, PAGES, pathFor, RETIRED } from "../src/routes.ts";
import { contactErrors, FIELDS, validateContact } from "../src/shared/contact.ts";

const SRC = new URL("../src/", import.meta.url);
const words = (text: string) => text.trim().split(/\s+/).length;

// ----- Projects --------------------------------------------------------------

test("every project has a unique slug and a case study page", () => {
  const slugs = projects.map((project) => project.slug);
  assert.equal(new Set(slugs).size, slugs.length, "duplicate slug");
  for (const slug of slugs) {
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.ok(existsSync(new URL(`case-studies/${slug}.tsx`, SRC)), `src/case-studies/${slug}.tsx is missing`);
  }
  const files = readdirSync(new URL("case-studies/", SRC)).map((file) => file.replace(/\.tsx$/, ""));
  assert.deepEqual(files.sort(), [...slugs].sort(), "a case study file has no project in content/projects.ts");
});

// A test count measures activity, not an outcome, so it never headlines a
// project. It may appear inside a case study's reliability notes.
test("no project leads with a test count", () => {
  for (const project of projects) {
    for (const field of ["summary", "decision", "evidence"] as const) {
      assert.doesNotMatch(project[field], /\b\d[\d,]*\s+(?:automated\s+)?tests?\b/i, `${project.title}: ${field} quotes a test count`);
    }
  }
});

test("project copy stays short enough to scan", () => {
  for (const project of projects) {
    assert.ok(words(project.summary) <= 50, `${project.title}: summary is ${words(project.summary)} words`);
    assert.ok(words(project.evidence) <= 60, `${project.title}: evidence is ${words(project.evidence)} words`);
    assert.ok(project.pipeline.length >= 4 && project.pipeline.length <= 7, `${project.title}: ${project.pipeline.length} pipeline steps`);
    assert.ok(project.stack.length >= 4 && project.stack.length <= 6, `${project.title}: ${project.stack.length} stack entries`);
  }
});

test("links are absolute https URLs", () => {
  const urls = [
    ...Object.values(PERSON.links),
    SITE.url,
    SITE.repository,
    ...projects.flatMap((project) => [project.source.kind === "public" ? project.source.repository : undefined, project.demo]),
  ].filter((url): url is string => Boolean(url));
  for (const url of urls) assert.equal(new URL(url).protocol, "https:", url);
});

test("experience bullets are complete sentences of a readable length", () => {
  for (const role of experience) {
    assert.ok(role.bullets.length >= 2 && role.bullets.length <= 5, `${role.organization}: ${role.bullets.length} bullets`);
    for (const bullet of role.bullets) {
      const n = words(bullet);
      assert.ok(n >= 12 && n <= 42, `${role.organization}: ${n}-word bullet`);
      assert.match(bullet, /\.$/, `${role.organization}: bullet should end with a full stop`);
    }
    if (role.caseStudy) assert.ok(projects.some((project) => project.slug === role.caseStudy), `${role.organization}: no case study "${role.caseStudy}"`);
  }
  assert.ok(education.length > 0);
});

test("a skill is listed once, in one tier", () => {
  const all = [...shownSkills.flatMap((group) => group.skills), ...familiarSkills];
  assert.equal(new Set(all).size, all.length, "a skill appears twice");
});

// ----- Font subset ----------------------------------------------------------

// Mirrors the unicode-range of the self-hosted font in styles/base.css. A
// character outside it falls back to another typeface mid-sentence.
const FONT_RANGES: [number, number][] = [
  [0x0000, 0x00ff], [0x0131, 0x0131], [0x0152, 0x0153], [0x02bb, 0x02bc], [0x02c6, 0x02c6], [0x02da, 0x02da],
  [0x02dc, 0x02dc], [0x0304, 0x0304], [0x0308, 0x0308], [0x0329, 0x0329], [0x2000, 0x206f], [0x20ac, 0x20ac],
  [0x2122, 0x2122], [0x2191, 0x2191], [0x2193, 0x2193], [0x2212, 0x2212], [0x2215, 0x2215], [0xfeff, 0xfeff], [0xfffd, 0xfffd],
];

// Every source file is scanned as text, so copy written in JSX is covered as
// well as the data modules.
test("all copy is drawable by the self-hosted font subset", () => {
  const files: URL[] = [];
  const walk = (dir: URL) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const url = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dir);
      if (entry.isDirectory()) walk(url);
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(url);
    }
  };
  walk(SRC);
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const ch of text) {
      const cp = ch.codePointAt(0)!;
      assert.ok(
        FONT_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi),
        `${file.pathname.split("/src/")[1]}: U+${cp.toString(16).toUpperCase().padStart(4, "0")} "${ch}" is outside the font subset`
      );
    }
  }
});

// ----- Routes and metadata --------------------------------------------------

test("every page's path leads back to the same page", () => {
  for (const route of PAGES.filter((route) => route.kind !== "not-found")) {
    const path = pathFor(route);
    assert.deepEqual(matchRoute(path), route, path);
    assert.deepEqual(matchRoute(path.replace(/\/$/, "") || "/"), route, `${path} without its trailing slash`);
  }
  assert.equal(matchRoute("/work/no-such-project/").kind, "not-found");
  assert.equal(matchRoute("/wp-admin").kind, "not-found");
});

test("a retired address is no longer a page, and leads to one that is", () => {
  const paths = PAGES.filter((route) => route.kind !== "not-found").map(pathFor);
  for (const [from, to] of Object.entries(RETIRED)) {
    assert.match(from, /^\/.+\/$/, `${from} is written with both slashes`);
    assert.equal(matchRoute(from).kind, "not-found", `${from} is still a page`);
    assert.ok(paths.includes(to), `${from} leads to ${to}, which is not a page`);
  }
});

test("titles and descriptions are unique and a sensible length", () => {
  const metas = PAGES.map(metaFor);
  assert.equal(new Set(metas.map((meta) => meta.title)).size, metas.length, "duplicate title");
  for (const meta of metas.filter((m) => m.indexable)) {
    assert.ok(meta.title.length <= 90, `${meta.path}: title is ${meta.title.length} characters`);
    assert.ok(meta.description.length >= 70 && meta.description.length <= 200, `${meta.path}: description is ${meta.description.length} characters`);
  }
  // A search for the name should find it at the start of the home page's
  // result, and the description whole: results cut it at about 160.
  const home = metaFor({ kind: "home" });
  assert.ok(home.title.startsWith(PERSON.name), "the home page's title does not lead with the name");
  assert.ok(home.description.includes(PERSON.name), "the home page's description does not name the person");
  assert.ok(home.description.length <= 160, `the home page's description is ${home.description.length} characters`);
});

test("the person's other names are forms of their own name", () => {
  const own = PERSON.name.split(" ");
  for (const other of PERSON.alternateNames) {
    const parts = other.split(" ");
    assert.notEqual(other, PERSON.name);
    assert.ok(parts.every((part) => own.includes(part)) && new Set(parts).size === parts.length, `"${other}" is not a form of "${PERSON.name}"`);
  }
});

// A case study cannot change before it went live, and the site's review date
// covers every change to every page.
test("a case study's dates are days in order: published, then updated, then the review date", () => {
  for (const project of projects) {
    for (const day of [project.published, project.updated]) {
      assert.match(day, /^\d{4}-\d{2}-\d{2}$/, project.title);
      assert.ok(!Number.isNaN(Date.parse(day)), `${project.title}: ${day} is not a day`);
    }
    assert.ok(project.published <= project.updated, `${project.title}: updated ${project.updated} before it was published ${project.published}`);
    assert.ok(project.updated <= SITE.updated, `${project.title}: updated ${project.updated} after the review date ${SITE.updated}`);
  }
});

// The sitemap's lastmod comes from the same field (scripts/prerender.mjs); the
// browser suite reads the built sitemap.
test("each page's last change is its own: a case study's updated, the home page's review date", () => {
  for (const route of PAGES) {
    assert.equal(metaFor(route).updated, route.kind === "case-study" ? route.project.updated : SITE.updated, pathFor(route));
  }
});

type Node = Record<string, unknown>;

// An object holding nothing but "@id" points to a node defined elsewhere.
const references = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(references);
  if (!value || typeof value !== "object") return [];
  const keys = Object.keys(value);
  return keys.length === 1 && keys[0] === "@id" ? [(value as Node)["@id"] as string] : Object.values(value).flatMap(references);
};

test("each page's head carries valid structured data and the right indexing", () => {
  const people = new Set<string>();
  for (const route of PAGES) {
    const head = renderHead(route);
    const blocks = [...head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(([, json]) => JSON.parse(json!));
    const meta = metaFor(route);
    if (meta.indexable) assert.match(head, new RegExp(`<link rel="canonical" href="${SITE.url}${meta.path}" />`));
    else assert.match(head, /<meta name="robots" content="noindex" \/>/);
    if (!meta.indexable) {
      assert.equal(blocks.length, 0, `${meta.path}: a page kept out of the index needs no structured data`);
      continue;
    }
    assert.equal(blocks.length, 1, `${meta.path}: the structured data should be one graph`);
    assert.equal(blocks[0]["@context"], "https://schema.org");
    const graph: Node[] = blocks[0]["@graph"];
    const types = graph.map((node) => node["@type"]);
    const node = (type: string) => graph.find((n) => n["@type"] === type)!;
    if (route.kind === "home") {
      assert.deepEqual(types, ["Person", "WebSite", "ProfilePage", "ItemList"]);
      assert.match(head, /rel="preload" as="image"/, "the home page preloads the portrait");
      assert.ok(String(node("ProfilePage").dateModified).startsWith(`${SITE.updated}T`), "the profile page's dateModified is not the review date");
    }
    if (route.kind === "case-study") {
      assert.deepEqual(types, ["TechArticle", "BreadcrumbList", "Person", "WebSite"]);
      const article = node("TechArticle");
      assert.ok(String(article.datePublished).startsWith(`${route.project.published}T`), `${meta.path}: datePublished is not the project's published`);
      assert.ok(String(article.dateModified).startsWith(`${route.project.updated}T`), `${meta.path}: dateModified is not the project's updated`);
      assert.equal(article.image, `${SITE.url}${meta.image}`, `${meta.path}: the article's image is not the case study's own card`);
    }
    const defined = new Set(graph.map((node) => node["@id"]));
    for (const id of references(graph)) assert.ok(defined.has(id), `${meta.path}: ${id} is pointed to but not defined on the page`);
    people.add(JSON.stringify(graph.find((node) => node["@type"] === "Person")));
  }
  assert.equal(people.size, 1, "the person is described differently on different pages");
});

// ----- Social cards ---------------------------------------------------------

const PUBLIC = new URL("../public/", import.meta.url);
const CARDS = new URL("images/og/", PUBLIC);

// scripts/gen-og-card.mjs draws the cards; the head states their size, so the
// size is read from each PNG's header rather than taken on trust.
test("each case study shares its own card, the other pages the site's, each a 1200x630 PNG", () => {
  for (const route of PAGES) {
    const meta = metaFor(route);
    assert.equal(meta.image, route.kind === "case-study" ? `/images/og/${route.project.slug}.png` : "/images/og-card.png", meta.path);
    const file = new URL(meta.image.slice(1), PUBLIC);
    assert.ok(existsSync(file), `public${meta.image} is missing: run node scripts/gen-og-card.mjs`);
    const png = readFileSync(file);
    assert.equal(png.subarray(1, 4).toString("latin1"), "PNG", `public${meta.image} is not a PNG`);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], `public${meta.image} is not 1200x630`);
    const head = renderHead(route);
    assert.ok(head.includes(`<meta property="og:image" content="${SITE.url}${meta.image}" />`), `${meta.path}: og:image is not its card`);
    assert.ok(head.includes('<meta property="og:image:width" content="1200" />') && head.includes('<meta property="og:image:height" content="630" />'));
    if (route.kind === "case-study") assert.ok(meta.imageAlt.includes(route.project.title), `${meta.path}: the card's alt text does not name the project`);
  }
  // A card left behind by a removed or renamed project would be published.
  const cards = readdirSync(CARDS).map((file) => file.replace(/\.png$/, ""));
  assert.deepEqual(cards.sort(), projects.map((project) => project.slug).sort(), "public/images/og/ holds a card for no case study, or misses one");
});

// ----- The contact form's rules ---------------------------------------------

const VALID = { name: "Jane", email: "jane@example.com", subject: "Hi", message: "Hello there." };

test("valid input passes, trimmed", () => {
  const result = validateContact({ ...VALID, name: "  Jane  " });
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.values.name, "Jane");
});

test("each field's problem is reported, and the API sees the first", () => {
  const { errors } = contactErrors({ name: "", email: "not-an-email", subject: "x".repeat(201), message: "" });
  assert.deepEqual(Object.keys(errors), ["name", "subject", "message", "email"]);
  assert.deepEqual(validateContact({}), { ok: false, field: "name", error: "Name is required." });
});

test("an address no mailbox could hold is refused", () => {
  for (const email of ["a@b.c\u0000", "a\u0007@b.co", "a@b.co\uD800", "no-at-sign", "two@@at.co"]) {
    assert.equal(validateContact({ ...VALID, email }).ok, false, JSON.stringify(email));
  }
});

test("an address that carries a display name, a second address or hidden characters is refused", () => {
  for (const email of ["Legit<intruder@evil.example>", "a,b@c.de", "a@b.c>,<x", "a;b@c.de", '"a"@b.co', "a\\b@c.de", "a@b.co\u202E", "a\u200B@b.co", "a\uFEFFb@c.co"]) {
    assert.equal(validateContact({ ...VALID, email }).ok, false, JSON.stringify(email));
  }
  // Ordinary addresses, and a joiner inside a name, still pass.
  for (const email of ["first.last+tag@example.co.uk", "o'brien@example.ie", "a_b-c@sub.example.com", "a\u200Cb@example.com"]) {
    assert.equal(validateContact({ ...VALID, email }).ok, true, JSON.stringify(email));
  }
});

test("length caps are enforced on every field", () => {
  for (const { name, max } of FIELDS) {
    const tooLong = name === "email" ? `${"a".repeat(max)}@b.co` : "a".repeat(max + 1);
    const result = validateContact({ ...VALID, [name]: tooLong });
    assert.equal(result.ok, false, name);
    if (!result.ok) assert.equal(result.field, name);
  }
});

test("non-object and non-string input count as empty, not as a crash", () => {
  for (const input of [null, undefined, 42, "text", [], { name: 1, email: {}, subject: [], message: true }]) {
    assert.equal(validateContact(input).ok, false);
  }
});
