// The theme, reduced motion, print, and a stylesheet that arrives late.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { PERSON } from "../src/content/site.ts";
import { expect, hydrated, test, violations } from "./support.ts";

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
      const link = document.querySelector(".project .link-row a:not(.button)");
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

test("reduced motion stops the caret", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const duration = await page.locator(".hero__caret").evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  expect(duration).toBeLessThan(0.001);
});

test("print hides the dock and the form and spells out links", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".dock")).toBeHidden();
  await expect(page.locator(".contact-form")).toBeHidden();
  // What the caret writes is on paper whole, wherever the page was.
  await expect(page.locator(".act__letter:not(.act__blocks *)").last()).toBeVisible();
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "1");
  const profile = page.locator(`main a[href="${PERSON.links.github}"]`);
  expect(await profile.evaluate((link) => getComputedStyle(link, "::after").content)).toContain("(");
});

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const ground = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

// Every section has the other of its theme's two grounds than the one before,
// and none is ever in the other theme.
for (const scheme of ["light", "dark"] as const) {
  test(`the sections take the two grounds of the ${scheme} theme in turns, and all text is 7:1 on both`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await hydrated(page);
    const seen = [await ground(page)];
    for (const id of ["experience", "work", "about", "contact"]) {
      await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: "instant" }), id);
      const before = seen.at(-1)!;
      // Two of them are two parts on: the caret's scene and the resume lie between.
      if (id === "experience" || id === "about") await expect.poll(() => ground(page)).toBe(before);
      else await expect.poll(() => ground(page)).not.toBe(before);
      await page.waitForTimeout(150);
      seen.push(await ground(page));
      expect(await theme(page)).toBe(scheme);
    }
    expect(new Set(seen).size).toBe(2);
    await page.evaluate(() => document.querySelector(".flow")!.remove());
    expect(violations(await new AxeBuilder({ page }).withRules(["color-contrast-enhanced"]).analyze())).toEqual([]);
  });
}

test("a page is in the system's theme until the visitor chooses, and follows it again once they choose the same", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await hydrated(page);
  expect(await theme(page)).toBe("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => theme(page)).toBe("light");

  const button = page.getByRole("button", { name: en.words.theme });
  await button.click();
  await expect.poll(() => theme(page)).toBe("dark");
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
