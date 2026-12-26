// The page at every width: what fits, what stays in view and where links lead.
import type { Locator } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { it } from "../src/content/it.ts";
import { projects } from "../src/content/projects.ts";
import { PERSON, SECTIONS } from "../src/content/site.ts";
import { contextWith, expect, hydrated, test } from "./support.ts";

// 280 is a folded phone. 900 and 1152 sit just above a breakpoint, where a
// layout has the least room.
for (const width of [280, 320, 390, 768, 900, 1024, 1152, 1440, 1920, 2560]) {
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

test("the home page's sections follow SECTIONS, and the dock leads to each and marks it", async ({ page }) => {
  await page.goto("/");
  const ids = await page.locator("main > section.section").evaluateAll((sections) => sections.map((section) => section.id));
  expect(ids).toEqual(SECTIONS.map((section) => section.id));
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const { id, label } of SECTIONS) {
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: label }).click();
    await expect(page.locator(`#${id}`)).toBeInViewport();
    await expect(page.locator(".dock [aria-current]")).toHaveText(label);
  }
});

test("the dock fits at every width, in both languages, each name in one line, a finger apart", async ({ page }) => {
  for (const [path, sections] of [
    ["/", en.sections],
    ["/it/", it.sections],
  ] as const) {
    await page.goto(path);
    for (const width of [280, 320, 359, 360, 390, 430, 767, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const dock = await page.locator(".dock").evaluate((bar) => {
        const { left, right } = bar.getBoundingClientRect();
        const links = [...bar.querySelectorAll("a, button")].map((link) => link.getBoundingClientRect());
        const names = [...bar.querySelectorAll("nav a")].map((link) => {
          const name = link.querySelector(".dock__name")!;
          const box = link.getBoundingClientRect();
          const text = document.createRange();
          text.selectNodeContents(name);
          const lines = new Set([...text.getClientRects()].map(({ top }) => Math.round(top))).size;
          const around = text.getBoundingClientRect();
          // The narrowest phones show the icons, and the names are read out.
          const drawn = getComputedStyle(name).position !== "absolute";
          return {
            lines,
            whole: drawn ? around.left >= box.left && around.right <= box.right : getComputedStyle(link.querySelector("svg")!).display !== "none",
          };
        });
        return { inside: left >= 0 && right <= innerWidth, names, smallest: Math.min(...links.flatMap(({ width, height }) => [width, height])) };
      });
      expect(dock, `${path} at ${width}px`).toMatchObject({ inside: true, names: sections.map(() => ({ lines: 1, whole: true })) });
      // Six of them in the width of a folded phone are a little closer.
      expect(dock.smallest, `${path} at ${width}px`).toBeGreaterThanOrEqual(width < 320 ? 40 : 44);
      for (const { label } of sections) await expect(page.locator(".dock").getByRole("link", { name: label, exact: true })).toBeVisible();
    }
  }
});

test("nothing focused or jumped to is under the dock", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await hydrated(page);
  const top = await page.locator(".dock").evaluate((dock) => dock.getBoundingClientRect().top);
  const topOf = async (link: Locator) => (await link.boundingBox())!.y;
  for (const link of await page.locator("main a:visible").all()) {
    await link.focus();
    // Where it comes to rest: WebKit loses its place when the focus goes on
    // while the page still moves, faster than a hand on the keyboard does.
    await expect
      .poll(
        async () => {
          const before = await topOf(link);
          await page.waitForTimeout(40);
          return before === (await topOf(link)) ? before : Infinity;
        },
        await link.innerText()
      )
      .toBeLessThan(top);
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
  const row = page.locator(".project").nth(1);
  await row.scrollIntoViewIfNeeded();
  // What a click at each point would reach.
  const linkAt = (selector: string) =>
    row.locator(selector).evaluate((element) => {
      const box = element.getBoundingClientRect();
      return (
        document
          .elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
          ?.closest("a")
          ?.getAttribute("href") ?? null
      );
    });
  const second = projects[1]!;
  expect(await linkAt(".project__title")).toBe(`/work/${second.slug}/`);
  expect(await linkAt(".link-row li:nth-child(2) a")).toBe(second.source.kind === "public" ? second.source.repository : null);
  expect(await linkAt(".project__body")).toBeNull();
  // One link to the case study in the row, not one on the name and another below it.
  await expect(row.locator(`a[href="/work/${second.slug}/"]`)).toHaveCount(1);
});

test("the resume and the facts are offered once, together, and not on the first screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const brief = page.locator(".line--brief");
  for (const resume of Object.values(PERSON.resumes)) {
    await expect(page.locator(`a[href="${resume}"]:visible`)).toHaveCount(1);
    await expect(brief.locator(`a[href="${resume}"]`)).toBeVisible();
  }
  // The one in the page's own language comes first, and lies on top.
  await expect(brief.getByRole("link").first()).toHaveAttribute("href", PERSON.resumes.en);
  await page.goto("/it/");
  await expect(brief.getByRole("link").first()).toHaveAttribute("href", PERSON.resumes.it);
  await page.goto("/");
  for (const fact of [PERSON.status, PERSON.location, PERSON.workAuthorization]) await expect(brief.getByText(fact, { exact: true })).toBeVisible();
  await expect(page.getByText(PERSON.workAuthorization)).toHaveCount(1);
});

// The lens is in step with the page, and a hand can move it (components/layout/lens.ts).
test("the dock's lens goes with the page, and drawn along the bar it leads to where it is let go", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  const lens = page.locator(".dock__lens");
  const link = (label: string) => page.locator(".dock").getByRole("link", { name: label });
  const middle = async (part: Locator) => {
    const box = (await part.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const put = (id: string, at: number) =>
    page.evaluate(([id, at]) => scrollBy({ top: document.getElementById(id)!.getBoundingClientRect().top - innerHeight * at, behavior: "instant" }), [
      id,
      at,
    ] as const);
  await expect(lens).toBeHidden();
  await put("experience", 0);
  await expect(lens).toBeVisible();
  const [first, second] = [await middle(link("Experience")), await middle(link("Work"))];
  await expect.poll(async () => (await middle(lens)).x).toBeCloseTo(first.x, 0);
  // Half way over to the next section it is on its way to the next name.
  await put("work", 0.65);
  await expect.poll(async () => (await middle(lens)).x).toBeGreaterThan(first.x + 5);
  expect((await middle(lens)).x).toBeLessThan(second.x - 5);

  const last = await middle(link("Contact"));
  await page.mouse.move(second.x, second.y);
  await page.mouse.down();
  await page.mouse.move(last.x, last.y, { steps: 8 });
  expect((await middle(lens)).x).toBeCloseTo(last.x, 0);
  await page.mouse.up();
  await expect(page.locator("#contact")).toBeFocused();
  await expect(page.locator(".dock [aria-current]")).toHaveText("Contact");
  // And a plain press is still a plain link.
  await link("About").click();
  await expect(page.locator("#about")).toBeFocused();
});

test("on a phone without JavaScript every section is one tap away and every project is in the page", async ({ browser }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/");
  for (const { id, label } of SECTIONS) {
    await page.locator(".dock").getByRole("link", { name: label }).click();
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
  await expect(page.locator(".project")).toHaveCount(projects.length);
  await context.close();
});

test("beside the portrait, the greeting and the claim stand in the middle of the window", async ({ page }) => {
  for (const [width, height] of [
    [844, 390],
    [1024, 768],
    [1440, 900],
    [1877, 866],
    [2560, 1300],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const copy = (await page.locator("h1").boundingBox())!;
    expect(Math.abs(copy.y + copy.height / 2 - height / 2), `${width}x${height}`).toBeLessThan(2);
    // The dock is over neither.
    expect(copy.y + copy.height, `${width}x${height}`).toBeLessThan((await page.getByRole("navigation").first().boundingBox())!.y);
  }
});
