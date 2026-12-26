// The scenes between the sections (components/home/Stage.tsx) and the end of the
// home page (Goodbye.tsx): one after each section and never two, on the screen
// whole in every window, and finished where nothing may move.
import type { Page } from "@playwright/test";
import { contextWith, expect, hydrated, LANGUAGES, PAGES, pagesOf, test } from "./support.ts";

const said = ({ before, right }: { before: string; right: string }) => `${before} ${right}`;

// Every scene follows the scroll by now and has said how far it is, and every line is in its letters.
const following = async (page: Page) => {
  await expect(page.locator(".stage:not([style])")).toHaveCount(0);
  await expect(page.locator(".line__text:not(:has(.visually-hidden))")).toHaveCount(0);
};

// Without the script a line is still in one piece (caret.ts takes it apart).
test("after each section of the home page comes one scene, and under each job another", async ({ browser }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  for (const { root, content } of LANGUAGES) {
    const { brief, captcha, drawers, films, guess, interview, same, turn } = content.words;
    await page.goto(root);
    const parts = await page.locator("main > *").evaluateAll((parts) => parts.map((part) => part.id || part.querySelector(".line__text")?.textContent));
    expect(parts).toEqual([
      "top",
      said(guess.line),
      "experience",
      said(films.dominoes.line),
      "work",
      said(films.duck.line),
      said(brief.line),
      said(films.pisa.line),
      "about",
      said(captcha.line),
      said(turn),
      "contact",
    ]);
    await expect(page.locator(".role > .stage .line__text")).toHaveText([interview.line, same.line, drawers.line].map(said));
    await expect(page.locator(".role")).toHaveCount(content.experience.length);
  }
  await context.close();
});

test("no page has two scenes in a row", async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path);
    expect(await page.locator(".stage").count(), path).toBeGreaterThan(1);
    await expect(page.locator(".stage + .stage"), path).toHaveCount(0);
  }
});

test("the home page alone says goodbye, and after the contact section", async ({ page }) => {
  for (const path of [...PAGES, "/no-such-page"]) {
    await page.goto(path);
    await expect(page.locator(".goodbye"), path).toHaveCount(LANGUAGES.some(({ root }) => root === path) ? 1 : 0);
  }
  for (const { root, content } of LANGUAGES) {
    await page.goto(root);
    // The contact section is the last of the page's own, and this is the first thing under it.
    await expect(page.locator("main:has(> #contact:last-child) + footer > .goodbye:first-child")).toHaveCount(1);
    await expect(page.locator(".goodbye .visually-hidden").first()).toHaveText(content.words.goodbye.said.join(" "));
  }
});

for (const [name, options] of [
  ["with reduced motion", { reducedMotion: "reduce" }],
  ["without JavaScript", { javaScriptEnabled: false }],
] as const) {
  for (const { root } of LANGUAGES)
    test(`every scene of ${root} and its case studies stands complete ${name}`, async ({ browser }) => {
      test.slow();
      const context = await contextWith(browser, options);
      const page = await context.newPage();
      for (const path of pagesOf(root)) {
        await page.goto(path);
        if (name === "with reduced motion") await hydrated(page);
        const wanting = await page.locator(".stage, .goodbye").evaluateAll((scenes) =>
          scenes.flatMap((scene) => {
            const missing: string[] = [];
            const view = scene.querySelector(".stage__view");
            if (view && getComputedStyle(scene).getPropertyValue("--go").trim() !== "1") missing.push("not at its end");
            if (view && getComputedStyle(view).position === "sticky") missing.push("pinned");
            if (scene.querySelector(".line__letter, .caret--writes, [data-waits]")) missing.push("waits to be written");
            for (const element of scene.querySelectorAll<HTMLElement>("*")) {
              // What a scene shows without words is in the words beside it.
              const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim());
              if (!text || element.closest("[aria-hidden='true'], .visually-hidden")) continue;
              let seen = 1;
              for (let box: HTMLElement | null = element; box && box !== scene; box = box.parentElement) seen *= Number(getComputedStyle(box).opacity);
              if (seen < 0.99 || getComputedStyle(element).visibility !== "visible") missing.push(element.textContent!);
            }
            return missing.map((what) => `${scene.className}: ${what}`);
          })
        );
        expect(wanting, path).toEqual([]);
        // A film stands there as its last picture.
        for (const film of await page.locator(".film").all()) {
          await film.scrollIntoViewIfNeeded();
          await expect.poll(() => film.locator("img").evaluate((still: HTMLImageElement) => still.complete && still.naturalWidth), path).toBeGreaterThan(0);
          await expect(film.locator("img, canvas").filter({ visible: true }), path).toHaveCount(1);
        }
      }
      await context.close();
    });
}

// A scene that played a little further on the way back would jump under the
// hand of whoever turns round.
for (const path of ["/", "/work/remindrai/"]) {
  test(`${path}: a scene plays with the scroll, and is as far at a place of the page on the way up as on the way down`, async ({ page }) => {
    await page.goto(path);
    await hydrated(page);
    await following(page);
    const { down, up } = await page.evaluate(async () => {
      const scenes = [...document.querySelectorAll<HTMLElement>(".stage")];
      const frame = () => new Promise(requestAnimationFrame);
      const places = Array.from({ length: 80 }, (_, i) => Math.round((i / 79) * (document.documentElement.scrollHeight - innerHeight)));
      const read = async (order: number[]) => {
        const seen = new Map<number, number[]>();
        for (const top of order) {
          scrollTo({ top, behavior: "instant" });
          await frame();
          await frame();
          seen.set(
            top,
            scenes.map((scene) => Number(scene.style.getPropertyValue("--go")))
          );
        }
        return places.map((place) => seen.get(place)!);
      };
      return { down: await read(places), up: await read(places.toReversed()) };
    });
    expect(up).toEqual(down);
    // From its first picture to its last, and never back.
    down[0]!.forEach((_, scene) => {
      const goes = down.map((at) => at[scene]!);
      expect([goes[0], goes.at(-1)]).toEqual([0, 1]);
      expect(goes).toEqual(goes.toSorted((a, b) => a - b));
    });
  });
}

// 1414 by 700 is a laptop's window with the browser's bars taken off; 320 is
// what WCAG 1.4.10 asks for.
for (const [width, height, pins] of [
  [320, 568, false],
  // A phone on its side, in Safari.
  [750, 342, false],
  [390, 844, true],
  [768, 1024, true],
  [1024, 768, true],
  [1414, 700, true],
  [1920, 1080, true],
] as const) {
  for (const { root } of LANGUAGES) {
    test(`every scene of ${root} and its case studies is on the screen whole in a window of ${width} by ${height}`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width, height });
      for (const path of pagesOf(root)) {
        await page.goto(path);
        await hydrated(page);
        await following(page);
        const { outside, loose } = await page.evaluate(async () => {
          const frame = () => new Promise(requestAnimationFrame);
          const outside: string[] = [];
          const loose: string[] = [];
          for (const stage of document.querySelectorAll<HTMLElement>(".stage")) {
            const scene = stage.querySelector(".stage__scene")!;
            const name = stage.querySelector(".line__text .visually-hidden")!.textContent!;
            const pinned = () => getComputedStyle(stage.firstElementChild!).position === "sticky";
            if (!pinned()) loose.push(name);
            // While it stands still, or on its way up the window.
            for (const part of [0.05, 0.5, 0.95]) {
              const { top, height } = stage.getBoundingClientRect();
              const to = pinned() ? top + part * (height - innerHeight) : scene.getBoundingClientRect().top - innerHeight * (0.8 - 0.7 * part);
              scrollTo({ top: scrollY + to, behavior: "instant" });
              await frame();
              await frame();
              const dock = document.querySelector(".dock")!.getBoundingClientRect().top;
              for (const element of stage.querySelectorAll<HTMLElement>(".line__text, .stage__scene *")) {
                // The street goes on behind its frame, and a film's edges are empty.
                if (element.closest(".film, .captcha__street > *, .visually-hidden") || element.parentElement!.closest("svg")) continue;
                const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
                const { opacity, visibility } = getComputedStyle(element);
                if (!width || !height || !Number(opacity) || visibility === "hidden") continue;
                const over = [left < -1 && "left", right > innerWidth + 1 && "right", ...(pinned() ? [top < -1 && "top", bottom > dock + 1 && "dock"] : [])];
                const [side] = over.filter(Boolean);
                if (side) outside.push(`${name} at ${part}: ${element.className || element.tagName} over the ${side}`);
              }
            }
          }
          return { outside: [...new Set(outside)], loose };
        });
        expect(outside, path).toEqual([]);
        if (pins) expect(loose, `${path}: these are too high to be pinned`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
      }
    });
  }
}
