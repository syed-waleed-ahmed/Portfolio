// Reduced motion, print, and a stylesheet that arrives late.
import { PERSON } from "../src/content/site.ts";
import { expect, test } from "./support.ts";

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

test("reduced motion stops the caret", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const duration = await page.locator(".hero__caret").evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  expect(duration).toBeLessThan(0.001);
});

test("print hides the header and the form and spells out links", async ({ page }) => {
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".site-header")).toBeHidden();
  await expect(page.locator(".contact-form")).toBeHidden();
  const profile = page.locator(`main a[href="${PERSON.links.github}"]`);
  expect(await profile.evaluate((link) => getComputedStyle(link, "::after").content)).toContain("(");
});
