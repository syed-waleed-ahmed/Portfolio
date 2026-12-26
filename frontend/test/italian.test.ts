// The Italian case studies say what the English ones say: the same figures,
// links and pictures. The words are a translator's; a number that
// changed in one language and not in the other is a mistake.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { en } from "../src/content/en.ts";
import { it } from "../src/content/it.ts";
import { projects } from "../src/content/projects.ts";

const ENGLISH = new URL("../src/case-studies/", import.meta.url);
const ITALIAN = new URL("it/", ENGLISH);
const files = readdirSync(ENGLISH).filter((name) => name.endsWith(".tsx"));

// Italian writes 0,096 and 5.000, so a number is compared by its digits.
const figures = (text: string) => [...text.matchAll(/\d+(?:[.,]\d+)*/g)].map(([number]) => number.replace(/[.,]/g, "")).sort();
// Where a word stands beside its line in a drawing goes by how long it is.
const drawn = (text: string) => text.replace(/labelOffset: \[[^\]]*\]/g, "");
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map(([, value]) => value!).sort();

test("every case study has its Italian page", () => {
  assert.deepEqual(readdirSync(ITALIAN).sort(), files.sort());
});

for (const file of files) {
  test(`${file} says the same in Italian`, () => {
    const english = readFileSync(new URL(file, ENGLISH), "utf8");
    const italian = readFileSync(new URL(file, ITALIAN), "utf8");
    const count = (list: string[]) => Object.fromEntries([...new Set(list)].map((value) => [value, list.filter((other) => other === value).length]));
    assert.deepEqual(count(figures(drawn(italian))), count(figures(drawn(english))), "figures");
    assert.deepEqual(all(italian, /href="([^"]+)"/g), all(english, /href="([^"]+)"/g), "links");
    assert.deepEqual(all(italian, /\bid: "([^"]+)"/g), all(english, /\bid: "([^"]+)"/g), "diagram ids");
    assert.deepEqual(all(italian, /from "([^"]+)"/g), all(english, /from "([^"]+)"/g), "imports");
  });
}

// What the demo films say (scripts/demos/films.js) is drawn into them, in each
// language's own file.
test("each project's demo film is planned in both languages, step for step, with the same figures", async () => {
  type Said = { title: string[]; steps: string[]; specs: string[][] };
  const { films } = (await import(new URL("../scripts/demos/films.js", import.meta.url).href)) as { films: Record<string, Record<"en" | "it", Said>> };
  assert.deepEqual(Object.keys(films).sort(), projects.map(({ slug }) => slug).sort());
  for (const [slug, film] of Object.entries(films)) {
    assert.equal(film.it.steps.length, film.en.steps.length, slug);
    assert.deepEqual(figures(film.it.steps.join(" ")), figures(film.en.steps.join(" ")), `${slug}: steps`);
    assert.deepEqual(
      film.it.specs.map((spec) => figures(spec.join(" "))),
      film.en.specs.map((spec) => figures(spec.join(" "))),
      `${slug}: figures`
    );
  }
});

// The home page's Italian is in content/it.ts, on the English facts.
test("the Italian content states the English figures", () => {
  // Written one way in each language: "part-time", "24/7" and the like aside,
  // every figure in a sentence is in both.
  const pairs = (a: unknown, b: unknown, path: string): [string, string, string][] => {
    if (typeof a === "string" && typeof b === "string") return [[a, b, path]];
    // As many steps, answers and comments in the one as in the other.
    if (Array.isArray(a)) assert.equal((b as unknown[]).length, a.length, path);
    if (a && b && typeof a === "object" && typeof b === "object")
      return Object.keys(a).flatMap((key) => pairs((a as never)[key], (b as never)[key], `${path}.${key}`));
    return [];
  };
  for (const [english, italian, path] of pairs(en, it, "content")) assert.deepEqual(figures(italian), figures(english), path);
});

// "a<code>pending</code>" reads as one word on the page.
test("no word is stuck to the code or the emphasis beside it", () => {
  for (const directory of [ENGLISH, ITALIAN]) {
    for (const file of files) {
      const stuck = readFileSync(new URL(file, directory), "utf8").match(/[\p{L}\d,;:.]<(?:code|strong|em)>|<\/(?:code|strong|em)>[\p{L}\d]/gu);
      assert.equal(stuck, null, `${directory === ITALIAN ? "it/" : ""}${file}`);
    }
  }
});

test("a scene's line fits its grid in both languages", () => {
  const texts = (value: unknown): string[] => (typeof value === "string" ? [value] : Object.values(value as object).flatMap(texts));
  for (const { words } of [en, it]) {
    for (const text of texts(words.scenes)) assert.ok(text.length <= 36, `"${text}" is ${text.length} characters`);
    for (const line of words.scenes.retrieval.pages) assert.ok(line.length <= 23, `"${line}" runs into the next column`);
    for (const line of [...words.scenes.judge.one, ...words.scenes.judge.two]) assert.ok(line.length <= 17, `"${line}" runs into the other answer`);
    for (const line of words.scenes.team.jobs) assert.ok(line.length <= 20, `"${line}" runs into its bar`);
  }
});
