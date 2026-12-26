// Regenerates the 1200x630 social cards that og:image points to: the site's
// card, frontend/public/images/og-card.png, which the home page and the 404
// page use, and one card per case study in frontend/public/images/og/, named
// by its slug.
//
// Run it after changing the portrait, name, role, font or palette, after
// changing a project's title or subtitle, and after adding a project:
//
//   npm i --no-save sharp fontkit wawoff2
//   node scripts/gen-og-card.mjs
//
// The favicons are not generated here. favicon.svg is hand-drawn artwork and
// the PNG and ICO versions are rasterised from it - see docs/design.md.
//
// The dependencies are installed on demand rather than kept in package.json:
// sharp ships ~30 MB of native binaries, and CI has no reason to pull that in
// to lint and build a static site. Install all three in one command - a
// separate `npm i --no-save` prunes whatever the previous one added.
//
// Everything it reads already lives in the repository - the portrait, the
// font, and the name, projects and card paths from the site's own modules,
// which Node loads with type stripping - so the output is reproducible from a
// clean checkout. Colours mirror the dark theme in
// frontend/src/styles/tokens.css.
import * as fontkit from "fontkit";
import sharp from "sharp";
import { decompress } from "wawoff2";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { projects } from "../frontend/src/content/projects.ts";
import { PERSON, SITE } from "../frontend/src/content/site.ts";
import { metaFor } from "../frontend/src/meta.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pub = (p) => path.join(root, "frontend/public", p);

const PHOTO = pub("images/Profile.webp");
const CUTOUT = pub("images/portrait-840.webp");
const FONT = pub("fonts/hanken-grotesk-latin-wght.woff2");

const BG = "#0e0a0c"; // --color-bg (dark)
const INK = "#f8edf1"; // --color-ink-strong
const SOFT = "#c9bfc3"; // --color-ink-soft
const MUTED = "#afa5a9"; // --color-ink-muted
const ACCENT = "#ff7aa5"; // --color-accent
const RULE = "#2e272a"; // --color-rule

const NAME = PERSON.name;
const ROLE = PERSON.title;
const GREETING = "hi, I'm";
const BLURB = ["I build LLM applications and the backend", "systems that keep them reliable."];
const DOMAIN = new URL(SITE.url).host;

const W = 1200;
const H = 630;
// Palette PNG: flat colours, text and one photo stay sharp in 256 colours,
// at a fraction of a full-colour file's size.
const PNG = { palette: true, colors: 256, quality: 100, effort: 10, compressionLevel: 9 };

// The site ships a variable WOFF2, and fontkit cannot apply variations to
// WOFF2 (its WOFF2 glyph decoder lacks the phantom points gvar needs). It can
// for TTF, so the file is decompressed to TTF in memory first.
const variable = fontkit.create(Buffer.from(await decompress(readFileSync(FONT))));
const weights = new Map();
function weight(wght) {
  if (!weights.has(wght)) weights.set(wght, variable.getVariation({ wght }));
  return weights.get(wght);
}

// Text is emitted as vector paths rather than <text>. The renderer would
// otherwise need the font installed system-wide and would silently substitute
// a fallback if it was not, producing assets in the wrong typeface. The font
// is the site's latin subset, so a character outside it fails here rather
// than drawing as an empty box.
function textPath(font, str, sizePx, x, baseline, fill, tracking = 0) {
  const scale = sizePx / font.unitsPerEm;
  const run = font.layout(str);
  const missing = run.glyphs.find((g) => g.id === 0);
  if (missing) throw new Error(`"${str}" has a character the font subset cannot draw`);
  let cursor = 0;
  const parts = [];
  for (const g of run.glyphs) {
    const d = g.path.toSVG();
    // Font space has +y up, SVG has +y down, hence the negative y scale.
    if (d) {
      parts.push(
        `<path d="${d}" fill="${fill}" transform="translate(${(x + cursor * scale).toFixed(2)} ${baseline}) scale(${scale} ${-scale})"/>`
      );
    }
    cursor += g.advanceWidth + tracking * font.unitsPerEm;
  }
  const width = (cursor - tracking * font.unitsPerEm) * scale;
  return { svg: parts.join(""), width };
}

// Breaks text into lines that fit `max` pixels, at spaces only.
function wrap(font, str, sizePx, max, tracking = 0) {
  const lines = [];
  let line = "";
  for (const word of str.split(" ")) {
    const longer = line ? `${line} ${word}` : word;
    if (line && textPath(font, longer, sizePx, 0, 0, "", tracking).width > max) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return [...lines, line];
}

// The same number of lines as wrap() needs, as even in length as they go,
// so a subtitle does not end on one word alone: what text-wrap: balance does
// for the headings on the site.
function balance(font, str, sizePx, max, tracking = 0) {
  const count = wrap(font, str, sizePx, max, tracking).length;
  let [lo, hi] = [0, max];
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2;
    if (wrap(font, str, sizePx, mid, tracking).length > count) lo = mid;
    else hi = mid;
  }
  return wrap(font, str, sizePx, hi, tracking);
}

// Fail loudly rather than shipping a card with text running off the edge.
function fits(label, left, t, right) {
  if (left + t.width > right) {
    throw new Error(`${label} overflows the card: needs ${Math.ceil(left + t.width)}px, have ${right}px`);
  }
}

// A rounded square of the photo.
async function portrait(size, radius) {
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#fff"/></svg>`
  );
  return sharp(PHOTO).resize(size, size).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
}

const kb = (file) => `${(statSync(file).size / 1024).toFixed(1)} KB`;

async function write(card, svg, overlays) {
  const out = pub(card.slice(1));
  mkdirSync(path.dirname(out), { recursive: true });
  await sharp(Buffer.from(svg)).composite(overlays).png(PNG).toFile(out);
  console.log(`${card.slice(1).padEnd(40)} ${W}x${H}  ${kb(out)}`);
}

// ===== The site's card =====
async function siteCard() {
  const TEXT_X = 72;
  // The portrait stands on the bar at the foot, against the right edge.
  const HEIGHT = 540;
  const cutout = await sharp(CUTOUT).resize({ height: HEIGHT }).png().toBuffer({ resolveWithObject: true });
  const left = W - cutout.info.width + 24;

  // The site's first screen in miniature: the greeting in the accent, the
  // name, the role, and the claim.
  const greeting = textPath(weight(500), GREETING, 30, TEXT_X, 178, ACCENT);
  const name = textPath(weight(700), NAME, 62, TEXT_X, 252, INK, -0.02);
  const role = textPath(weight(500), ROLE, 32, TEXT_X, 304, SOFT);
  const l1 = textPath(weight(600), BLURB[0], 28, TEXT_X, 388, INK, -0.01);
  const l2 = textPath(weight(600), BLURB[1], 28, TEXT_X, 426, INK, -0.01);
  const url = textPath(weight(500), DOMAIN, 22, TEXT_X, 520, MUTED);

  // The photo's own margin is empty, so the words may reach a little into it.
  for (const [label, t] of [["greeting", greeting], ["name", name], ["role", role], ["blurb 1", l1], ["blurb 2", l2]]) {
    fits(label, TEXT_X, t, left + 90);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
       <rect width="${W}" height="${H}" fill="${BG}"/>
       <rect x="${TEXT_X}" y="470" width="540" height="1" fill="${RULE}"/>
       <rect x="0" y="${H - 8}" width="${W}" height="8" fill="${ACCENT}"/>
       ${greeting.svg}${name.svg}${role.svg}${l1.svg}${l2.svg}${url.svg}
     </svg>`;

  // Cut at the card's edge, since an overlay may not reach past it.
  const input = await sharp(cutout.data).extract({ left: 0, top: 0, width: W - left, height: HEIGHT }).png().toBuffer();
  await write(metaFor({ kind: "home", locale: "en" }).image, svg, [{ input, left, top: H - 8 - HEIGHT }]);
}

// ===== A case study's card =====
// The case study's heading as the page sets it, title over subtitle, under a
// label in the accent; below the rule, the author with the portrait the site
// card shows, and the address. Only what the page itself shows publicly.
async function caseStudyCard(project) {
  const X = 90;
  const RIGHT = W - X;
  const RULE_Y = 470;
  // Sizes and the distances between baselines, in pixels. `before` is the
  // distance from the baseline of the line above.
  const LABEL = { size: 28, cap: 20 };
  const TITLE = { size: 76, lead: 84, before: 84 };
  const SUB = { size: 40, lead: 52, before: 76 };

  const titleLines = balance(weight(700), project.title, TITLE.size, RIGHT - X, -0.02);
  const subLines = balance(weight(400), project.subtitle, SUB.size, RIGHT - X);
  if (titleLines.length > 2 || subLines.length > 3) {
    throw new Error(`${project.slug}: the title takes ${titleLines.length} lines and the subtitle ${subLines.length}; at most 2 and 3 fit`);
  }

  // The block of label, title and subtitle is centred above the rule, from
  // the label's cap height to the last line's baseline.
  const height =
    LABEL.cap + TITLE.before + (titleLines.length - 1) * TITLE.lead + SUB.before + (subLines.length - 1) * SUB.lead;
  const labelBase = Math.round((RULE_Y - height) / 2) + LABEL.cap;
  const titleBase = labelBase + TITLE.before;
  const subBase = titleBase + (titleLines.length - 1) * TITLE.lead + SUB.before;

  const AVATAR = 72;
  const avatarTop = RULE_Y + Math.round((H - 8 - RULE_Y - AVATAR) / 2);
  const BYLINE_X = X + AVATAR + 24;

  // [what it is, the drawn text, where it starts]
  const texts = [
    ["label", textPath(weight(600), "Case study", LABEL.size, X, labelBase, ACCENT), X],
    ...titleLines.map((line, i) => [`title ${i + 1}`, textPath(weight(700), line, TITLE.size, X, titleBase + i * TITLE.lead, INK, -0.02), X]),
    ...subLines.map((line, i) => [`subtitle ${i + 1}`, textPath(weight(400), line, SUB.size, X, subBase + i * SUB.lead, SOFT), X]),
    ["name", textPath(weight(600), NAME, 30, BYLINE_X, avatarTop + 31, INK, -0.01), BYLINE_X],
    ["address", textPath(weight(500), DOMAIN, 22, BYLINE_X, avatarTop + 64, MUTED), BYLINE_X],
  ];
  for (const [label, t, left] of texts) fits(`${project.slug}: ${label}`, left, t, RIGHT);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
       <rect width="${W}" height="${H}" fill="${BG}"/>
       <rect x="${X}" y="${RULE_Y}" width="${RIGHT - X}" height="1" fill="${RULE}"/>
       <rect x="0" y="${H - 8}" width="${W}" height="8" fill="${ACCENT}"/>
       ${texts.map(([, t]) => t.svg).join("")}
     </svg>`;

  await write(metaFor({ kind: "case-study", locale: "en", project }).image, svg, [{ input: await portrait(AVATAR, 6), left: X, top: avatarTop }]);
}

await siteCard();
for (const project of projects) await caseStudyCard(project);
