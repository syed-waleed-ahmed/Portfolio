// The page at every width: what fits, what stays in view and where links lead.
import { projects } from "../src/content/projects.ts";
import { PERSON, SECTIONS } from "../src/content/site.ts";
import { expect, hydrated, test } from "./support.ts";

// 900 and 1152 sit just above a breakpoint: the header's links appear at
// 1024 and the section heads move beside their content at 1152, and each
// once ran out of room a little above where it switched.
for (const width of [320, 390, 768, 900, 1024, 1152, 1440, 1920, 2560]) {
  test(`nothing scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/work/remindrai/", "/work/self-correcting-rag/"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}

test("no text is smaller than 14px", async ({ page }) => {
  for (const path of ["/", "/work/remindrai/"]) {
    await page.goto(path);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((el) => !el.closest("svg, .visually-hidden, .honeypot") && [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()))
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 14)
        .map((el) => `${el.tagName.toLowerCase()}.${el.className} ${getComputedStyle(el).fontSize}`)
    );
    expect(small, path).toEqual([]);
  }
});

test("links within a page scroll and focus without putting a fragment in the address", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Contact" }).click();
  await expect(page.locator("#contact")).toBeInViewport();
  await expect(page.locator("#contact")).toBeFocused();
  expect(new URL(page.url()).hash).toBe("");

  await page.goto("/work/remindrai/");
  await hydrated(page);
  const entry = page.locator(".case__toc a").nth(2);
  const target = (await entry.getAttribute("href"))!;
  await entry.click();
  await expect(page.locator(target)).toBeInViewport();
  expect(new URL(page.url()).hash).toBe("");
});

test("an address with a fragment opens at its section and loses the fragment", async ({ page }) => {
  await page.goto("/#contact");
  await hydrated(page);
  await expect(page.locator("#contact")).toBeInViewport();
  await expect.poll(() => new URL(page.url()).hash).toBe("");
});

test("the home page's sections follow SECTIONS, and the header links reach them", async ({ page }) => {
  await page.goto("/");
  const ids = await page.locator("main > section.section").evaluateAll((sections) => sections.map((section) => section.id));
  expect(ids).toEqual(SECTIONS.map((section) => section.id));
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const { id, label } of SECTIONS) {
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: label }).click();
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
});

test("the header's contents fit inside it at every width", async ({ page }) => {
  for (const width of [320, 390, 768, 900, 1023, 1024, 1100, 1152, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const spill = await page.locator(".site-header__inner").evaluate((bar) => bar.scrollWidth - bar.clientWidth);
    expect(spill, `at ${width}px`).toBeLessThanOrEqual(0);
  }
});

test("a section's heading stays in view beside its content on a desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const head = page.locator("#work .section__head");
  const top = () => head.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await page.evaluate(() => window.scrollTo({ top: document.getElementById("work")!.offsetTop + 400, behavior: "instant" }));
  const pinned = await top();
  await page.evaluate(() => window.scrollBy({ top: 600, behavior: "instant" }));
  expect(await top()).toBe(pinned);
  await expect(head).toBeInViewport();
});

// The measure is set in ch, and this face's "0" is wider than its average
// letter: a typical full line holds about 70 characters and the longest
// about 80 (82 in Chromium on Linux, which places glyphs a little
// differently). A 68ch measure gave 82 and 91, and the bounds sit between.
test("running text keeps its measure, about 70 to 80 characters a line", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/work/remindrai/");
  // Every rendered line but each paragraph's last, counted glyph by glyph.
  const lines = await page.locator(".case__section > p").evaluateAll((paragraphs) =>
    paragraphs.flatMap((paragraph) => {
      const counts = new Map<number, number>();
      const range = document.createRange();
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (let i = 0; i < node.textContent!.length; i += 1) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const rect = range.getClientRects()[0];
          if (rect) counts.set(Math.round(rect.top), (counts.get(Math.round(rect.top)) ?? 0) + 1);
        }
      }
      return [...counts.values()].slice(0, -1);
    })
  );
  lines.sort((a, b) => a - b);
  const typical = lines[Math.floor(lines.length / 2)]!;
  expect(typical).toBeGreaterThan(55);
  expect(typical).toBeLessThanOrEqual(75);
  expect(lines[lines.length - 1]).toBeLessThanOrEqual(86);
});

test("a project's name leads to its case study, and its other links still lead to theirs", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const row = page.locator(".project").first();
  await row.scrollIntoViewIfNeeded();
  // What a click at each point would reach.
  const linkAt = (selector: string) =>
    row.locator(selector).evaluate((element) => {
      const box = element.getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest("a")?.getAttribute("href") ?? null;
    });
  const second = projects[1]!;
  expect(await linkAt(".project__title")).toBe(`/work/${second.slug}/`);
  expect(await linkAt(".link-row li:nth-child(2) a")).toBe(second.source.kind === "public" ? second.source.repository : null);
  expect(await linkAt(".project__body")).toBeNull();
  // One link to the case study in the row, not one on the name and another below it.
  await expect(row.locator(`a[href="/work/${second.slug}/"]`)).toHaveCount(1);
});

test("the resume is linked from the header only", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(`a[href="${PERSON.links.resume}"]:visible`)).toHaveCount(1);
  await expect(page.locator(`main a[href="${PERSON.links.resume}"]`)).toHaveCount(0);
});

test("on a phone the menu opens without JavaScript and lists every section and the resume", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/");
  await page.locator(".site-menu summary").click();
  for (const { label } of SECTIONS) await expect(page.locator(".site-menu").getByRole("link", { name: label })).toBeVisible();
  await expect(page.locator(".site-menu").getByRole("link", { name: /Resume/ })).toBeVisible();
  // Every project and every case study are in the HTML before any script.
  await expect(page.locator(".project")).toHaveCount(projects.length - 1);
  // A tap anywhere else closes the menu, still without a script.
  await page.mouse.click(40, 700);
  await expect(page.locator(".site-menu")).not.toHaveAttribute("open");
  await context.close();
});
