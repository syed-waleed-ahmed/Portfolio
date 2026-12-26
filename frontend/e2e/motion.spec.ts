// What moves on its own: that it ends, and that nobody who asked for less
// motion gets it.
import { en } from "../src/content/en.ts";
import { contextWith, expect, hydrated, test } from "./support.ts";

// WCAG 2.2.2: past five seconds it would need a control to stop it.
test("a project's scene plays once and comes to rest within five seconds", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  const scene = page.locator(".plate").first();
  const text = () => scene.evaluate((plate) => plate.textContent);
  await scene.scrollIntoViewIfNeeded();
  const during = await text();
  await page.waitForTimeout(4600);
  const settled = await text();
  expect(settled).not.toBe(during);
  await page.waitForTimeout(400);
  expect(await text()).toBe(settled);
});

// Every drawing of the code behind the page is one call; it is the only canvas
// on a case study.
test("the code behind the page rests within five seconds, and moves again with the pointer", async ({ page }) => {
  await page.addInitScript(() => {
    // A test browser draws without a graphics card, which the site declines.
    WebGL2RenderingContext.prototype.getExtension = () => null;
    const context = HTMLCanvasElement.prototype.getContext as (kind: string, options?: object) => RenderingContext | null;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) {
      return context.call(this, kind, { ...options, failIfMajorPerformanceCaveat: false });
    } as typeof HTMLCanvasElement.prototype.getContext;
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    Object.assign(window, { drawn: 0 });
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      (window as unknown as { drawn: number }).drawn++;
      draw.apply(this, args);
    };
  });
  const drawn = () => page.evaluate(() => (window as unknown as { drawn: number }).drawn);
  await page.goto("/work/llm-as-judge/");
  await hydrated(page);
  await page.waitForTimeout(400);
  test.skip((await drawn()) === 0, "this browser has no WebGL here");
  await page.waitForTimeout(6000);
  const atRest = await drawn();
  await page.waitForTimeout(500);
  expect(await drawn()).toBe(atRest);
  await page.mouse.move(100, 300);
  await page.mouse.move(400, 420, { steps: 6 });
  await expect.poll(drawn).toBeGreaterThan(atRest);
});

test("with reduced motion the scenes are still, and complete", async ({ browser }) => {
  const context = await contextWith(browser, { reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await hydrated(page);
  const before = await page.locator(".plate").first().textContent();
  await page.locator(".plate").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect(await page.locator(".plate").first().textContent()).toBe(before);
  expect(before).toContain("the rent is due today");
  // What the caret writes for everyone else is written already, in the page's
  // own flow and no taller than it has to be.
  await expect(page.locator(".act__line").first()).toHaveText(`${en.words.act.guess.before} ${en.words.act.guess.right}`);
  await expect(page.locator(".act__letter, .act__caret")).toHaveCount(0);
  expect((await page.locator(".act").boundingBox())!.height).toBeLessThan(900);
  // Nor does anything between the sections wait to be written.
  await expect(page.locator(".line .act__line").last()).toHaveText(`${en.words.turn.before} ${en.words.turn.right}`);
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "1");
  await context.close();
});

// The scene after the hero (components/home/caret.ts) is one state for each
// place of the page: down writes it, up takes it back.
test("the caret writes as the page is scrolled, and unwrites on the way back", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  const { guess, test: last } = en.words.act;
  await expect(page.locator(".act > .act__caret")).toBeAttached();
  const to = (part: number) =>
    page.evaluate((part) => {
      const act = document.querySelector<HTMLElement>(".act")!;
      const top = act.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (act.offsetHeight - innerHeight) * part, behavior: "instant" });
    }, part);
  const written = (line: number) =>
    page
      .locator(".act__line")
      .nth(line)
      .evaluate((text) => [...text.querySelectorAll("[data-on]")].map((letter) => letter.textContent).join(""));
  const solid = (text: string) => text.replaceAll(" ", "");
  // For a screen reader each sentence is there from the start.
  await expect(page.locator(".act__line .visually-hidden").first()).toHaveText(`${guess.before} ${guess.right}`);
  expect(await written(0)).toBe("");
  await to(1);
  await expect.poll(() => written(0)).toBe(solid(guess.before + guess.right));
  await expect.poll(() => written(2)).toBe(solid(last.before + last.breaks));
  await expect(page.locator(".act__blocks > [data-on]")).toHaveCount(92);
  await to(0.02);
  await expect.poll(() => written(2)).toBe("");
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => written(0)).toBe("");
  await expect(page.locator(".hero__caret")).toBeVisible();
});

// Chromium drops the transition with an error, and shows the page all the same,
// where the stylesheet stands too late in the head (scripts/prerender.mjs).
test("one page turns into the next", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "other browsers may change pages at once");
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  await page.addInitScript(() => addEventListener("pagereveal", (event) => (document.documentElement.dataset.turned = String(Boolean(event.viewTransition)))));
  await page.goto("/");
  await hydrated(page);
  await page.locator('a[href="/work/llm-as-judge/"]').first().click();
  await expect(page).toHaveURL(/llm-as-judge/);
  await expect(page.locator("html")).toHaveAttribute("data-turned", "true");
  expect(errors).toEqual([]);
});

// Between two sections (components/home/Line.tsx).
test("a line is written as it comes up the window, the resume with it, and the caret waits at its end", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  const { brief, turn } = en.words;
  await expect(page.locator(".act__caret--line")).toHaveCount(3);
  const put = (selector: string, at: number) =>
    page.evaluate(
      ([selector, at]) => scrollBy({ top: document.querySelector(selector)!.getBoundingClientRect().top - innerHeight * at, behavior: "instant" }),
      [selector, at] as const
    );
  const written = (selector: string) =>
    page
      .locator(`${selector} .act__line`)
      .evaluate((text) => [...text.querySelectorAll("[data-on]")].map((letter) => letter.textContent).join(""))
      .then((text) => text.replaceAll(" ", ""));
  const solid = ({ before, right }: { before: string; right: string }) => (before + right).replaceAll(" ", "");

  await put(".line--brief", 0.94);
  await expect(page.locator(".sheet")).toHaveCount(2);
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "0");
  await put(".line--brief", 0);
  await expect.poll(() => written(".line--brief")).toBe(solid(brief.line));
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "1");

  const last = "#about ~ .line";
  await put(last, 0.95);
  await expect.poll(() => written(last)).toBe("");
  await put("#contact", 0.3);
  await expect.poll(() => written(last)).toBe(solid(turn));
  // Behind the full stop, and not in the form: there it would look as if the
  // visitor were typing already.
  const caret = page.locator(`${last} .act__caret`);
  await expect(caret).toHaveAttribute("data-rests");
  const [mark, stop] = [(await caret.boundingBox())!, (await page.locator(`${last} .act__letter[data-on]`).last().boundingBox())!];
  expect(Math.abs(mark.x - (stop.x + stop.width))).toBeLessThan(2);
  expect(mark.y).toBeGreaterThanOrEqual(stop.y);
  expect(mark.y + mark.height).toBeLessThanOrEqual(stop.y + stop.height);
});
