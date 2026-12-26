// The film the home page opens with. It plays on the first visit and on every
// reload, holds the page still until it is over, and then leaves by itself.
import type { Page } from "@playwright/test";
import { contextWith, expect, hydrated, test } from "./support.ts";

test.use({ firstVisit: true });

const film = (page: Page) => page.locator(".opening");
const over = (page: Page) => expect(film(page)).toHaveCount(0, { timeout: 25_000 });

// The film is not shown where the processor draws, as it does here. This
// browser keeps that to itself, and a drawing takes it no time, or as long as
// a test says.
const drawing = (milliseconds: number) => {
  const { prototype } = WebGL2RenderingContext;
  const ask = prototype.getParameter;
  prototype.getParameter = function (name) {
    return name === 0x9246 || name === this.RENDERER ? "a graphics card" : ask.call(this, name);
  };
  prototype.drawArraysInstanced = () => {
    const until = performance.now() + milliseconds;
    while (performance.now() < until);
  };
};

test.beforeEach(({ context }) => context.addInitScript(drawing, 0));

test("the opening film gives way to the page by itself", async ({ page }) => {
  await page.goto("/");
  await expect(film(page).locator("canvas")).toBeVisible();
  await over(page);
  await expect(page.locator("h1")).toBeInViewport();
  await expect(page.locator("html")).not.toHaveAttribute("data-opening");
});

test("nothing scrolls the page or ends the film before its time, except Escape", async ({ page }) => {
  await page.goto("/it/");
  await expect(page.locator("html")).toHaveAttribute("data-opening", "playing");
  // There the film leaves at once, as it should.
  test.skip(await page.evaluate(() => !document.createElement("canvas").getContext("webgl2")), "this browser has no WebGL here");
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

test("it plays again on a reload from the middle of the page, not on the way back from a case study", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-opening", "playing");
  await page.keyboard.press("Escape");
  await expect(film(page)).toHaveCount(0);

  await page.evaluate(() => scrollTo({ top: 2000, behavior: "instant" }));
  await page.reload();
  await expect(film(page)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-opening", "playing");
  expect(await page.evaluate(() => scrollY)).toBe(0);

  await page.goto("/work/remindrai/");
  const films: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/opening-")) films.push(request.url());
  });
  await page.goto("/");
  await hydrated(page);
  await expect(film(page)).toHaveCount(0);
  // Nor is it loaded for nothing.
  expect(films).toEqual([]);
});

test("on a computer too slow for it the film ends early", async ({ page }) => {
  await page.addInitScript(drawing, 50); // six times a frame
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-opening", "playing");
  await expect(film(page)).toHaveCount(0, { timeout: 12_000 }); // the whole of it takes half a minute
});

test("without JavaScript the page is there at once", async ({ browser }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false }, true);
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".opening__film")).toBeHidden();
  await expect(page.locator("h1")).toBeInViewport();
  await context.close();
});

test("no opening film with reduced motion, nor on the way to a section", async ({ browser, page }) => {
  const context = await contextWith(browser, { reducedMotion: "reduce" }, true);
  const still = await context.newPage();
  const films: string[] = [];
  still.on("request", (request) => {
    if (request.url().includes("/opening-")) films.push(request.url());
  });
  await still.goto("/");
  await hydrated(still);
  await expect(film(still)).toHaveCount(0);
  expect(films).toEqual([]);
  await context.close();

  await page.goto("/#contact");
  await hydrated(page);
  await expect(film(page)).toHaveCount(0);
});
