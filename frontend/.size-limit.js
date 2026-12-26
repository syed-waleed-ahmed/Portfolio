// Size budgets, checked by `npm run size` after a build. Each stands a little
// above what the site weighs today, so that growth is a decision: raise a
// budget in the change that needs it, with the reason beside it.
//
// Vite names a shared chunk after the module it starts with, so the files a
// page loads change name as the code changes. The page budgets therefore read
// each built page and count exactly the scripts it references (its entry and
// the modules it preloads), rather than guessing file names. Lazy chunks are
// budgeted by the names their source files give them.
import { readdirSync, readFileSync, statSync } from "node:fs";

const MISSING = ["dist/missing-build.js"];
const here = (path) => new URL(path, import.meta.url);

const scriptsOf = (page) => {
  try {
    const html = readFileSync(here(`dist/${page}`), "utf8");
    return [...new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map(([, path]) => `dist/${path}`))];
  } catch {
    return MISSING;
  }
};

// The built files of a folder in src/assets. A poster, a scene's film and a
// case study's chunk share a project's name, so a file is known by its name,
// its kind and its size: Vite copies a picture or a video as it is. A picture
// small enough for Vite to write into a script has no file, and counts there.
const builtFrom = (folder, wanted) => {
  try {
    const built = readdirSync(here("dist/assets/"));
    const files = readdirSync(here(`src/assets/${folder}/`)).flatMap((source) => {
      if (!wanted.test(source)) return [];
      const { size } = statSync(here(`src/assets/${folder}/${source}`));
      const [stem, kind] = [source.slice(0, source.lastIndexOf(".")), source.slice(source.lastIndexOf("."))];
      const copy = built.find(
        (name) =>
          name.startsWith(`${stem}-`) &&
          name.endsWith(kind) &&
          name.length === stem.length + kind.length + 9 &&
          statSync(here(`dist/assets/${name}`)).size === size
      );
      return copy ? [{ path: `dist/assets/${copy}`, size }] : [];
    });
    return files.length ? files.sort((a, b) => b.size - a.size).map(({ path }) => path) : MISSING;
  } catch {
    return MISSING;
  }
};
const largestOf = (folder, wanted) => builtFrom(folder, wanted).slice(0, 1);

const asItIs = { gzip: false, brotli: false };

export default [
  // React and the words of the page: 70 kB of it is React.
  { name: "Home page scripts (entry and preloads)", path: scriptsOf("index.html"), gzip: true, limit: "108 kB" },
  // The Italian words come on top of the English facts they are laid over.
  { name: "Home page scripts, in Italian", path: scriptsOf("it/index.html"), gzip: true, limit: "120 kB" },
  { name: "Case study page scripts, its own chunk included", path: scriptsOf("work/remindrai/index.html"), gzip: true, limit: "109 kB" },
  {
    name: "Largest case study, its chunks in both languages",
    path: "dist/assets/remindrai-*.js",
    gzip: true,
    limit: "16 kB",
  },
  // What moves, on every page together. It is loaded once a page is up and
  // holds nothing back, but a phone still has to read it. 4 kB of it is the
  // second way everything goes, under a finger, where a scene can be drawn along
  // by hand and its film comes late, and 1 kB keeps the dock in the middle of the
  // window with whatever stands beside it.
  {
    name: "Everything that moves, after the page",
    path: [
      "flow",
      "tokenPortrait",
      "play",
      "respect",
      "travel",
      "caret",
      "lens",
      "glass",
      "turn",
      "depart",
      "pace",
      "gl",
      "pointer",
      "brew",
      "ease",
      "near",
      "fold",
      "discover",
      "follow",
      "rush",
    ].map((name) => `dist/assets/${name}-*.js`),
    gzip: true,
    limit: "41 kB",
  },
  // One sheet for every page: the opening film, the dock and most of the scenes
  // are drawn in it instead of in pictures or scripts.
  { name: "The stylesheet every page waits for", path: "dist/assets/index-*.css", gzip: true, limit: "19.5 kB" },
  { name: "The one font file", path: "dist/fonts/*.woff2", ...asItIs, limit: "36 kB" },
  // The scroll plays these, so each is whole before it moves. The home page has
  // three, each asked for near its scene; a case study has one.
  { name: "The three films of the home page's scenes", path: builtFrom("films", /^(dominoes|duck|pisa)\.webp$/), ...asItIs, limit: "800 kB" },
  { name: "The largest film of a scene", path: largestOf("films", /\.webp$/), ...asItIs, limit: "340 kB" },
  // Stands there until the film does, and in its place without the script.
  { name: "The largest last picture of a scene", path: largestOf("films", /-still\.webp$/), ...asItIs, limit: "22 kB" },
  // Half a minute at 1080p, silent. A page has one, in the reader's language,
  // and asks for it only on play. 3 MB in 30 seconds is 0.8 Mbit/s, which a
  // slow phone connection keeps up with.
  { name: "The largest demo film, on play", path: largestOf("demos", /\.webm$/), ...asItIs, limit: "3 MB" },
  // No visitor loads the twelve. A deploy uploads them, and the repository
  // keeps every version of them for good.
  { name: "All demo films, for the repository's sake", path: builtFrom("demos", /\.webm$/), ...asItIs, limit: "32 MB" },
  // One on each case study.
  { name: "The largest demo poster", path: largestOf("demos", /\.webp$/), ...asItIs, limit: "45 kB" },
];
