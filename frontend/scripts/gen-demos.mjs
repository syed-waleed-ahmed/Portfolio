// Makes the demo films of the case studies (docs/design.md, Generated assets):
//
//   node scripts/gen-demos.mjs [slug,slug] [en,it]     writes src/assets/demos/
//   node scripts/gen-demos.mjs --stills [slug] [en]    a sheet of each film's moments instead, to look at
//
// The recordings (scripts/demos/record.mjs) and the opening clips are far too
// large for the repository. They are read from ../demo-takes, or from the
// folder in DEMO_TAKES. Needs a Chromium-based browser with VP9: Microsoft Edge,
// or whatever PLAYWRIGHT_CHANNEL names.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FaDiscord, FaEnvelope, FaTelegram, FaWhatsapp } from "react-icons/fa";
import { films } from "./demos/films.js";

const HERE = fileURLToPath(new URL("demos/", import.meta.url));
const TAKES = process.env.DEMO_TAKES ?? fileURLToPath(new URL("../../demo-takes/", import.meta.url));
const OUT = fileURLToPath(new URL("../src/assets/demos/", import.meta.url));
const FONT = fileURLToPath(new URL("../public/fonts/hanken-grotesk-latin-wght.woff2", import.meta.url));
const TYPES = { ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".woff2": "font/woff2" };
const STILLS = 16;

const stills = process.argv.includes("--stills");
const [which, locales = "en,it"] = process.argv.slice(2).filter((word) => !word.startsWith("--"));
if (!existsSync(TAKES)) throw new Error(`No recordings in ${TAKES}. Set DEMO_TAKES to the folder they are in.`);

// The four channels RemindrAI writes to, as outlines a canvas can fill.
const icons = Object.fromEntries(
  Object.entries({ Email: FaEnvelope, WhatsApp: FaWhatsapp, Telegram: FaTelegram, Discord: FaDiscord }).map(([name, icon]) => {
    const drawn = renderToStaticMarkup(createElement(icon));
    const [, width, height] = drawn.match(/viewBox="0 0 (\d+) (\d+)"/);
    return [name, { width: Number(width), height: Number(height), path: drawn.match(/ d="([^"]+)"/)[1] }];
  })
);

const PAGE = `<!doctype html><meta charset="utf-8"><title>gen-demos</title>
<style>@font-face { font-family: Hanken; src: url(/font.woff2) format("woff2"); font-weight: 100 900 }</style>
<canvas width="1920" height="1080"></canvas><script type="module" src="/page.js"></script>`;

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (request.method === "PUT") {
    const parts = await Array.fromAsync(request);
    writeFileSync(join(OUT, path.replace("/out/", "")), Buffer.concat(parts));
    return response.end();
  }
  if (path === "/") return response.setHeader("Content-Type", "text/html").end(PAGE);
  if (path === "/icons.json") return response.end(JSON.stringify(icons));
  const file = path === "/font.woff2" ? FONT : path.startsWith("/takes/") ? join(TAKES, path.slice(7)) : join(HERE, path);
  if (!existsSync(file)) return response.writeHead(404).end();
  const data = readFileSync(file);
  response.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
  // A video can only be stepped through when its server answers ranges.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
  if (!range) return response.setHeader("Accept-Ranges", "bytes").end(data);
  const [from, to] = [Number(range[1]), range[2] ? Number(range[2]) : data.length - 1];
  response.writeHead(206, { "Content-Range": `bytes ${from}-${to}/${data.length}` }).end(data.subarray(from, to + 1));
}).listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "msedge" });
const page = await browser.newPage();
page.on("pageerror", (error) => console.error(error.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.ready);

for (const slug of which?.split(",") ?? Object.keys(films)) {
  for (const locale of locales.split(",")) {
    const length = await page.evaluate(async ([s, l]) => (window.now = await window.film(s, l)).length, [slug, locale]);
    if (stills) {
      const moments = Array.from({ length: STILLS }, (_, i) => ((i + 0.5) * length) / STILLS);
      const cells = await page.evaluate(async (times) => {
        const drawn = [];
        for (const time of times) {
          await window.now.paint(time);
          drawn.push(document.querySelector("canvas").toDataURL("image/jpeg"));
        }
        return drawn;
      }, moments);
      const sheet = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      const images = cells.map((src) => `<img width="100%" src="${src}">`).join("");
      await sheet.setContent(`<body style="margin: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px">${images}`);
      await sheet.screenshot({ path: join(TAKES, `${slug}.${locale}.png`), fullPage: true });
      await sheet.close();
      console.log(`${slug} ${locale}: ${length.toFixed(1)} s, ${join(TAKES, `${slug}.${locale}.png`)}`);
    } else {
      const size = await page.evaluate(() => window.now.save());
      console.log(`${slug} ${locale}: ${length.toFixed(1)} s, ${(size / 1e6).toFixed(2)} MB`);
    }
  }
}
await browser.close();
server.close();
