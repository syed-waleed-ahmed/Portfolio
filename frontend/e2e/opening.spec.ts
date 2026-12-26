// The film the home page opens with. It plays once in a tab, holds the page
// still until it is over, and then leaves by itself.
import type { Page } from "@playwright/test";
import { contextWith, expect, hydrated, LANGUAGES, test } from "./support.ts";

test.use({ firstVisit: true });

const film = (page: Page) => page.locator(".opening");
const over = (page: Page) => expect(film(page)).toHaveCount(0, { timeout: 12_000 });
const playing = (page: Page) => expect(page.locator("html")).toHaveAttribute("data-opening", "playing");
// The script that plays it, each time it is asked for.
function scripts(page: Page) {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (/\/brew-[^/]*\.js$/.test(request.url())) asked.push(request.url());
  });
  return asked;
}

for (const { root, content } of LANGUAGES) {
  test(`the opening film of ${root} says its line and gives way to the page by itself, within five seconds`, async ({ page }) => {
    await page.addInitScript(() => {
      const seen = { said: "", lasted: 0, late: 0, uncovered: 0 };
      Object.assign(window, { seen });
      let [began, last] = [0, 0];
      const look = (now: number) => {
        const film = document.querySelector(".opening");
        if (began && !film) return;
        if (film && document.documentElement.dataset.opening === "playing") {
          began ||= now;
          // A slow machine shows it slower and leaves none of it out.
          seen.lasted += last ? Math.min(50, now - last) : 0;
          seen.late += last ? Math.max(0, now - last - 50) : 0;
          last = now;
          const said = [...film.querySelectorAll(".opening__words i[data-on]")].map((letter) => letter.textContent).join("");
          if (said.length > seen.said.length) seen.said = said;
          // Until the caret opens, the two halves of the cover meet, and reach
          // as far as the page does beside the place kept for the scroll bar.
          const halves = [...film.querySelectorAll(".opening__half")];
          const [here, there] = halves.map((half) => half.getBoundingClientRect());
          if (!halves[0]!.getAnimations().length)
            seen.uncovered = Math.max(
              seen.uncovered,
              here!.left,
              document.documentElement.getBoundingClientRect().right - there!.right,
              there!.left - here!.right
            );
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto(root);
    await playing(page);
    await over(page);
    await expect(page.locator("h1")).toBeInViewport();
    await expect(page.locator("html")).not.toHaveAttribute("data-opening");
    const seen = await page.evaluate(() => (window as unknown as { seen: { said: string; lasted: number; late: number; uncovered: number } }).seen);
    // Two seconds behind, the film ends itself (components/home/Opening.tsx), which has a test of its own.
    test.skip(seen.said !== content.words.opening.says && seen.late > 2000, "this machine is too slow for the film");
    expect(seen.said).toBe(content.words.opening.says);
    expect(seen.lasted).toBeGreaterThan(2000);
    expect(seen.lasted).toBeLessThan(5000);
    expect(seen.uncovered).toBeLessThanOrEqual(0);
  });
}

test("the opening film fits the window, in both languages", async ({ page }) => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [768, 1024],
    [1440, 900],
    [2560, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const { root } of LANGUAGES) {
      await page.goto(root);
      await playing(page);
      const outside = () =>
        film(page).evaluate((film) =>
          [...film.querySelectorAll(".opening__cup > *, .opening__words i, .opening__warns")].flatMap((part) => {
            const { left, right, top, bottom } = part.getBoundingClientRect();
            return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight ? [part.textContent] : [];
          })
        );
      // The cup falls into it from above.
      await expect.poll(outside, `${root} at ${width} by ${height}`).toEqual([]);
      // Or the next page would open without it.
      await page.evaluate(() => sessionStorage.removeItem("opened"));
    }
  }
});

test("nothing scrolls the page or ends the film before its time, except Escape", async ({ page }) => {
  await page.goto("/it/");
  await playing(page);
  await page.mouse.move(200, 300);
  await page.mouse.wheel(0, 1200);
  await page.mouse.click(200, 300);
  await page.keyboard.press("PageDown");
  await page.waitForTimeout(400);
  await expect(film(page)).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);

  await page.keyboard.press("Escape");
  await expect(film(page)).toHaveCount(0, { timeout: 3000 });
  await page.mouse.wheel(0, 1200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

test("it plays once in a tab: a reload leaves the reader where they were, and so does the way back from a case study", async ({ page }) => {
  const asked = scripts(page);
  await page.goto("/");
  await playing(page);
  await expect.poll(() => asked.length).toBe(1);
  await page.keyboard.press("Escape");
  await expect(film(page)).toHaveCount(0);

  asked.length = 0;
  for (const top of [2000, 9000, 0]) {
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), top);
    await page.waitForTimeout(300);
    await page.reload();
    await hydrated(page);
    await expect(film(page)).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(top);
  }

  await page.goto("/work/remindrai/");
  await page.goto("/");
  await hydrated(page);
  await expect(film(page)).toHaveCount(0);
  // Nor is it loaded for nothing.
  expect(asked).toEqual([]);
});

test("on a computer too slow for it the film ends early", async ({ page }) => {
  await page.addInitScript(() => {
    const work = () => {
      const until = performance.now() + 300; // eighteen frames
      while (performance.now() < until);
      requestAnimationFrame(work);
    };
    requestAnimationFrame(work);
  });
  await page.goto("/");
  await playing(page);
  await over(page); // the whole of it takes half a minute
});

test("without JavaScript the page is there at once", async ({ browser }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false }, true);
  const page = await context.newPage();
  await page.goto("/");
  await expect(film(page)).toBeHidden();
  await expect(page.locator("h1")).toBeInViewport();
  await context.close();
});

test("no opening film with reduced motion, nor on the way to a section", async ({ browser, page }) => {
  const context = await contextWith(browser, { reducedMotion: "reduce" }, true);
  const still = await context.newPage();
  const asked = scripts(still);
  await still.goto("/");
  await hydrated(still);
  await expect(film(still)).toHaveCount(0);
  expect(asked).toEqual([]);
  await context.close();

  await page.goto("/#contact");
  await hydrated(page);
  await expect(film(page)).toHaveCount(0);
});
