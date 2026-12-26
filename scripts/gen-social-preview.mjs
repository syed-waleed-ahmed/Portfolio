// Takes the picture GitHub shows for the repository, and the one at the head of
// the README: the first screen of the site itself in its light theme, with the
// address under it where the dock is. 1280x640, twice as fine, and under the
// megabyte GitHub takes.
//
// Run it after a change to the hero, against the built site:
//
//   npm run build && npm --prefix frontend run preview   (in another terminal)
//   node scripts/gen-social-preview.mjs [address]
//
// Then upload .github/social-preview.png in the repository's settings, under
// General, Social preview: GitHub has no other way to set it.
import { createRequire } from "node:module";
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SITE } from "../frontend/src/content/site.ts";

const { chromium } = createRequire(new URL("../frontend/package.json", import.meta.url))("@playwright/test");
const from = process.argv[2] ?? "http://127.0.0.1:4321/";
const out = fileURLToPath(new URL("../.github/social-preview.png", import.meta.url));

const browser = await chromium.launch({ channel: "msedge", args: ["--enable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2, colorScheme: "light", locale: "en-GB" });
await page.route(/cloudflare/, (route) => route.abort());
await page.addInitScript(() => sessionStorage.setItem("opened", "")); // without the opening film
await page.goto(from);
// Until the portrait has been made and has shown each part of the claim.
await page.waitForTimeout(6000);
await page.evaluate((address) => {
  document.querySelector(".dock").style.display = "none";
  const line = document.querySelector(".hero__greeting").cloneNode();
  line.textContent = address;
  Object.assign(line.style, { position: "absolute", insetBlockStart: "100%", color: "var(--color-ink-muted)" });
  document.querySelector(".hero__copy").append(line);
}, new URL(SITE.url).host);
await page.waitForTimeout(500);
await page.screenshot({ path: out });
await browser.close();
console.log(`${out}  ${(statSync(out).size / 1024).toFixed(0)} KB`);
