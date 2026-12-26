// Size budgets, checked by `npm run size` after a build.
//
// Vite names a shared chunk after the module it starts with, so the files a
// page loads change name as the code changes. The page budgets therefore read
// each built page and count exactly the scripts it references (its entry and
// the modules it preloads), rather than guessing file names. Lazy chunks are
// budgeted by the names their source files give them.
import { readdirSync, readFileSync } from "node:fs";

const scriptsOf = (page) => {
  try {
    const html = readFileSync(new URL(`dist/${page}`, import.meta.url), "utf8");
    return [...new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map(([, path]) => `dist/${path}`))];
  } catch {
    return ["dist/missing-build.js"];
  }
};

// A poster and a screenshot are both WebP in dist/assets, so the posters are
// found by the names of their sources, which carry no width.
const DEMO_POSTERS = readdirSync(new URL("src/assets/demos/", import.meta.url))
  .filter((name) => name.endsWith(".webp"))
  .map((name) => `dist/assets/${name.replace(".webp", "")}-????????.webp`);

export default [
  { name: "Home page scripts (entry and preloads)", path: scriptsOf("index.html"), gzip: true, limit: "97 kB" },
  // The Italian words come on top of the English facts they are laid over.
  { name: "Home page scripts, in Italian", path: scriptsOf("it/index.html"), gzip: true, limit: "105 kB" },
  { name: "Case study page scripts, its own chunk included", path: scriptsOf("work/remindrai/index.html"), gzip: true, limit: "99 kB" },
  {
    name: "Largest case study, its chunks in both languages",
    path: "dist/assets/remindrai-*.js",
    gzip: true,
    limit: "16 kB",
  },
  { name: "The stylesheet every page waits for", path: "dist/assets/index-*.css", gzip: true, limit: "9 kB" },
  { name: "The one font file", path: "dist/fonts/*.woff2", gzip: false, brotli: false, limit: "36 kB" },
  // Six pictures at four widths. A page loads one picture at one width, and
  // the largest file, 1920px wide for a dense screen, is about 102 kB.
  { name: "Case study screenshots, lazy, AVIF, every width", path: "dist/assets/*.avif", gzip: false, brotli: false, limit: "920 kB" },
  { name: "Case study screenshots at 960px, what a phone loads", path: "dist/assets/*-960-*.avif", gzip: false, brotli: false, limit: "170 kB" },
  // One of the two, by the shape of the screen.
  { name: "The opening film, wide", path: "dist/assets/opening-wide-*.webm", gzip: false, brotli: false, limit: "480 kB" },
  { name: "The opening film, tall", path: "dist/assets/opening-tall-*.webm", gzip: false, brotli: false, limit: "420 kB" },
  // Three recordings. A page asks for one, and only once it is played.
  { name: "Demo videos, on play", path: ["dist/assets/*.webm", "!dist/assets/opening-*.webm"], gzip: false, brotli: false, limit: "12 MB" },
  // Loaded with the page, one on each of three case studies.
  { name: "Demo video posters", path: DEMO_POSTERS, gzip: false, brotli: false, limit: "300 kB" },
];
