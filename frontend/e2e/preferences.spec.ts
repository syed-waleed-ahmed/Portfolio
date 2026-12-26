// The theme, reduced motion, print, and a stylesheet that arrives late.
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { PERSON } from "../src/content/site.ts";
import { expect, hasWebGL, hydrated, LANGUAGES, pixels, test, unfold, violations } from "./support.ts";

// Inside a size container, Chromium takes a stylesheet that arrives after
// the page for a change of style: a transition declared on a link at rest
// then ran from the browser's own blue, and a button's from its grey.
test("a stylesheet that arrives late does not fade colours in", async ({ page }) => {
  await page.route(/\/assets\/index-[^/]+\.css$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.addInitScript(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const frame = () => {
      const link = document.querySelector(".project .link-row a");
      const button = document.querySelector('button[type="submit"]');
      // Only once the stylesheet is in: an earlier reading would itself be
      // a style to animate from.
      if (document.styleSheets.length && link && button) seen.add(`${getComputedStyle(link).color} ${getComputedStyle(button).backgroundColor}`);
      if (performance.now() < 3000) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await page.goto("/");
  const seen = () => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
  await expect.poll(async () => (await seen()).length).toBeGreaterThan(0);
  // Longer than the transition this guards against.
  await page.waitForFunction(() => performance.now() > 1500);
  expect(await seen()).toHaveLength(1);
});

// A colour as the browser computes it, whether it is a token or written out.
const computed = (page: Page, colour: string) =>
  page.evaluate((colour) => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = colour;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, colour);

// The scripts read a token's colour back from an element (components/ui/gl.ts).
// With a transition on it, however short, they get the colour from before, and
// the page's ground is then the other theme's.
for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`the ground a script gives the page is its theme's own, with motion set to ${reducedMotion}`, async ({ page }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion });
      for (const path of ["/", "/work/remindrai/"]) {
        await page.goto(path);
        const given = () => page.evaluate(() => document.documentElement.style.backgroundColor);
        await expect.poll(given, `${path}, ${colorScheme}`).not.toBe("");
        expect(await computed(page, await given()), `${path}, ${colorScheme}`).toBe(await computed(page, "var(--color-bg)"));
      }
    }
  });
}

// What draws behind the page needs a graphics card, which a test browser does
// not have. A canvas that is there all the same, and not drawn, would cover the
// ground, and neither a computed colour nor axe would tell.
for (const colorScheme of ["light", "dark"] as const) {
  test(`the window shows the ground of the ${colorScheme} theme behind the page, with a graphics card or without`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/work/llm-as-judge/");
    await hydrated(page);
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType("resource").some(({ name }) => /\/flow-/.test(name)))).toBe(true);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const seen = (await pixels(page, { x: 0, y: 0, width: 12, height: 400 })).flat();
    const count = seen.reduce((count, colour) => count.set(colour, (count.get(colour) ?? 0) + 1), new Map<string, number>());
    // The code is faint and thin: most of what is there is the ground.
    const [most] = [...count].toSorted((a, b) => b[1] - a[1])[0]!;
    expect(most).toBe(await computed(page, "var(--color-bg)"));
  });
}

test("reduced motion stops the caret", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const duration = await page.locator(".hero .caret").evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  expect(duration).toBeLessThan(0.001);
});

test("print hides what paper cannot do, and spells out the links and the lines", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".caret--writes").last()).toBeAttached();
  if (await hasWebGL(page)) await expect(page.locator(".portrait")).toHaveAttribute("data-live", "true", { timeout: 15_000 });
  await page.emulateMedia({ media: "print" });
  for (const hidden of [".dock", ".contact-form", ".cup", ".ending", ".flow", ".caret", ".film", ".captcha", ".labels"]) {
    await expect(page.locator(hidden).filter({ visible: true }), hidden).toHaveCount(0);
  }
  // The photo is printed, and not the portrait in words, which has the colours of the theme.
  await expect(page.locator(".portrait canvas")).toBeHidden();
  await expect(page.locator(".portrait img")).toHaveCSS("opacity", "1");
  // What the caret writes is on paper whole, wherever the page was, and once.
  const { line } = en.words.captcha;
  for (const letter of await page.locator(".stage--captcha .line__meant .line__letter").all()) await expect(letter).toBeVisible();
  await expect(page.locator(".stage--captcha .line__meant")).toHaveText(line.right);
  await expect(page.locator(".line__guess").filter({ visible: true })).toHaveCount(0);
  // And what the scenes say, though they were not played.
  for (const step of en.words.captcha.steps) await expect(page.locator(".steps").getByText(step, { exact: true })).toBeVisible();
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "1");
  const profile = page.locator(`main a[href="${PERSON.links.github}"]`);
  expect(await profile.evaluate((link) => getComputedStyle(link, "::after").content)).toContain("(");
});

test("a case study prints without its film, and with what is folded away", async ({ page }) => {
  for (const { root } of LANGUAGES) {
    await page.goto(`${root}work/llm-as-judge/`);
    await hydrated(page);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".demo")).toBeHidden();
    await expect(page.locator("details[open]")).toHaveCount(0);
    for (const part of ["how", "results"]) await expect(page.locator(`#${part} .deep > .told > p`).first(), part).toBeVisible();
    await expect(page.locator("#how svg.diagram")).toBeVisible();
    await expect(page.locator("#results table")).toBeVisible();
    await page.emulateMedia({ media: "screen" });
  }
});

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const ground = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

// The page goes from one of its theme's two grounds to the other at every element
// that says so, and is never in the other theme.
for (const [scheme, path] of (["light", "dark"] as const).flatMap(
  (scheme) =>
    [
      [scheme, "/"],
      [scheme, "/work/remindrai/"],
    ] as const
)) {
  test(`${path} goes through the two grounds of the ${scheme} theme in turns, and all text is 7:1 on both`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const to = (part: Locator) => part.evaluate((element) => scrollBy({ top: element.getBoundingClientRect().top - innerHeight * 0.3, behavior: "instant" }));
    await page.goto(path);
    await hydrated(page);
    const grounds = [await computed(page, "var(--color-bg)"), await computed(page, "var(--color-bg-turned)")];
    expect(new Set(grounds).size).toBe(2);
    await expect.poll(() => ground(page)).toBe(grounds[0]);
    const turns = await page.locator("[data-turn]").all();
    expect(turns.length).toBeGreaterThan(4);
    for (const [i, part] of turns.entries()) {
      await to(part);
      await expect.poll(() => ground(page), `${path}, turn ${i + 1}`).toBe(grounds[(i + 1) % 2]);
      expect(await theme(page)).toBe(scheme);
    }
    // pages.spec.ts holds the text to the first ground; this is the other.
    await to(turns.findLast((_, i) => i % 2 === 0)!);
    await expect.poll(() => ground(page)).toBe(grounds[1]);
    await unfold(page);
    await page.evaluate(() => document.querySelector(".flow")?.remove());
    expect(violations(await new AxeBuilder({ page }).withRules(["color-contrast-enhanced"]).analyze()), path).toEqual([]);
  });
}

test("a page is in the system's theme until the visitor chooses, and follows it again once they choose the same", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await hydrated(page);
  expect(await theme(page)).toBe("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => theme(page)).toBe("light");

  // The ground goes with it, however often it is turned: a script keeps what it has once asked for.
  const button = page.getByRole("button", { name: en.words.theme });
  const own = async () =>
    (await computed(page, await page.evaluate(() => document.documentElement.style.backgroundColor))) === (await computed(page, "var(--color-bg)"));
  for (const next of ["dark", "light", "dark", "light"]) {
    await button.click();
    await expect.poll(() => theme(page)).toBe(next);
    await expect.poll(own, `the ground of the ${next} theme`).toBe(true);
    await expect(page.locator("html")).not.toHaveAttribute("data-spreads");
  }
  await button.click();
  await expect.poll(() => theme(page)).toBe("dark");
  await expect(page.locator("html")).not.toHaveAttribute("data-spreads");
  const chosen = await ground(page);
  // The choice holds on the next page, from before anything is drawn.
  await page.goto("/work/remindrai/", { waitUntil: "commit" });
  await expect.poll(() => theme(page)).toBe("dark");
  await hydrated(page);
  expect(await ground(page)).toBe(chosen);

  await page.waitForTimeout(300);
  await button.click();
  await expect.poll(() => theme(page)).toBe("light");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => theme(page)).toBe("dark");
});
