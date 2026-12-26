// The scenes between the sections (components/home/Stage.tsx) and the end of the
// home page (Ending.tsx): one after each section and never two, on the screen
// whole in every window, and finished where nothing may move.
import type { Page } from "@playwright/test";
import { contextWith, expect, hydrated, LANGUAGES, PAGES, pagesOf, test, unpainted } from "./support.ts";

const said = ({ before, right }: { before: string; right: string }) => `${before} ${right}`;

// Every scene follows the scroll by now and has said how far it is, and every line is in its letters.
const following = async (page: Page) => {
  await expect(page.locator(".stage__scene:not([style])")).toHaveCount(0);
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
      "contact",
    ]);
    // A link to the form leads to the line that gives the visitor the word.
    await expect(page.locator("#contact > .line:first-child .line__text")).toHaveText(said(turn));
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

test("no scene cuts a card or its shadow short of the window's edge, and none makes the page wider", async ({ browser }) => {
  test.slow();
  for (const [width, hasTouch] of [
    [320, true],
    [390, true],
    [820, true],
    [1528, false],
  ] as const) {
    const context = await contextWith(browser, { viewport: { width, height: 700 }, hasTouch, reducedMotion: "reduce" });
    const page = await context.newPage();
    for (const path of pagesOf("/")) {
      await page.goto(path);
      const cut = await page.locator(".stage").evaluateAll((scenes) => {
        const wide = document.documentElement.clientWidth;
        const cuts = scenes.flatMap((scene) => {
          const clips: DOMRect[] = [];
          for (let around = scene.querySelector(".stage__scene"); around && around.localName !== "main"; around = around.parentElement)
            if (getComputedStyle(around).overflowX !== "visible") clips.push(around.getBoundingClientRect());
          return [...scene.querySelectorAll(".stage__scene *")].filter((card) => {
            const { boxShadow } = getComputedStyle(card);
            if (boxShadow === "none" || boxShadow.includes("inset")) return false;
            // How far it is blurred: the third length, after its place.
            const reach = Number.parseFloat(boxShadow.replace(/rgba?\([^)]*\)/, "").match(/-?[\d.]+px/g)![2]!);
            const { left, right } = card.getBoundingClientRect();
            return clips.some((clip) => clip.right < Math.min(right + reach, wide) - 1 || clip.left > Math.max(left - reach, 0) + 1);
          });
        });
        const past = [...document.querySelectorAll(".label")].filter((label) => {
          const column = label.closest(".stage__scene")!.getBoundingClientRect();
          const { left, right } = label.getBoundingClientRect();
          return left < column.left - 1 || right > column.right + 1;
        });
        return [...cuts, ...past].map((card) => card.className).concat(document.documentElement.scrollWidth > wide ? ["wider"] : []);
      });
      expect(cut, `${path} at ${width}`).toEqual([]);
    }
    await context.close();
  }
});

test("every page says that it ends, right after the last of it", async ({ page }) => {
  for (const { root, content } of LANGUAGES) {
    const { home, "case-study": project } = content.words.endings;
    for (const path of pagesOf(root)) {
      await page.goto(path);
      const last = path === root ? "#contact" : "#limits";
      await expect(page.locator(`main:has(${last}:last-child) + footer > .ending:first-child`), path).toHaveCount(1);
      const { before, right } = path === root ? home : project;
      await expect(page.locator(".ending .line__text"), path).toHaveText(new RegExp(`${before} ${right}`.replaceAll(".", "\\.")));
    }
    // There was nothing to read here, but it ends in the same way.
    await page.goto(`${root}no-such-page`);
    await expect(page.locator("footer > .ending > .ending__net")).toBeVisible();
    await expect(page.locator(".ending .line")).toHaveCount(0);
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
        const wanting = await page.locator(".stage, .ending").evaluateAll((scenes) =>
          scenes.flatMap((scene) => {
            const missing: string[] = [];
            const view = scene.querySelector(".stage__view");
            if (view && getComputedStyle(scene.querySelector(".stage__scene")!).getPropertyValue("--go").trim() !== "1") missing.push("not at its end");
            if (view && getComputedStyle(view).position === "sticky") missing.push("pinned");
            if (scene.querySelector(".line__letter, .caret--writes")) missing.push("waits to be written");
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

// The page goes slowly as long as it plays, and not a moment longer: it is at its
// end a little before the window lets go of it, for the page is on its way by then.
test("the page goes on as soon as a scene has ended", async ({ page }) => {
  for (const path of ["/", "/work/remindrai/"]) {
    await page.goto(path);
    await hydrated(page);
    await following(page);
    const ends = await page.locator(".stage:not([data-loose])").evaluateAll(async (scenes) => {
      const ends = [];
      for (const scene of scenes) {
        const { bottom, height } = scene.getBoundingClientRect();
        if (height < innerHeight * 1.4) continue;
        const from = scrollY + bottom - innerHeight; // where the window lets go of it
        const far = async (before: number) => {
          scrollTo({ top: from - before * innerHeight, behavior: "instant" });
          for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
          return Number(scene.querySelector<HTMLElement>(".stage__scene")!.style.getPropertyValue("--go"));
        };
        ends.push({ scene: scene.className, before: (await far(0.3)) < 1, there: (await far(0.24)) > 0.99 });
      }
      return ends;
    });
    expect(ends.length, path).toBeGreaterThan(1);
    expect(
      ends.filter(({ before, there }) => !before || !there),
      path
    ).toEqual([]);
  }
});

// A page that stops from one moment to the next seems to be stuck. Under an even
// scroll a scene comes to its place as softly as it leaves it again.
test("the page slows down into a scene and speeds up out of it, and never stops at once", async ({ page }) => {
  test.slow(); // over a hundred pictures for each scene
  await page.goto("/");
  await hydrated(page);
  await following(page);
  await unpainted(page);
  const steps = await page.locator(".stage:not([data-loose])").evaluateAll(async (scenes) => {
    const all: number[][] = [];
    for (const scene of scenes) {
      const from = scene.getBoundingClientRect().top + scrollY - innerHeight;
      const steps = [];
      let last = NaN;
      for (let i = 0; i <= 60; i++) {
        scrollTo({ top: from + (i / 20) * innerHeight, behavior: "instant" });
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const { top } = scene.firstElementChild!.getBoundingClientRect();
        steps.push(((last - top) / innerHeight) * 20);
        last = top;
      }
      all.push(steps.slice(1));
    }
    return all;
  });
  for (const speeds of steps) {
    // As fast as the page at first and at last, all but still between, and never backwards.
    expect(speeds[0]).toBeCloseTo(1, 1);
    expect(speeds.at(-1)).toBeCloseTo(1, 1);
    expect(Math.min(...speeds)).toBeLessThan(0.1);
    expect(Math.min(...speeds)).toBeGreaterThan(-0.05);
    const changes = speeds.slice(1).map((speed, i) => Math.abs(speed - speeds[i]!));
    expect(Math.max(...changes), speeds.map((speed) => speed.toFixed(2)).join(" ")).toBeLessThan(0.2);
  }
});

// A scene that played a little further on the way back would jump under the
// hand of whoever turns round.
for (const path of ["/", "/work/remindrai/"]) {
  test(`${path}: a scene plays with the scroll, and is as far at a place of the page on the way up as on the way down`, async ({ page }) => {
    await page.goto(path);
    await hydrated(page);
    await following(page);
    const { down, up } = await page.evaluate(async () => {
      const scenes = [...document.querySelectorAll<HTMLElement>(".stage__scene")];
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
            // From where it has come to its place until it is over, or on its way up the window.
            for (const part of [0.3, 0.5, 0.75]) {
              const { top, height } = stage.getBoundingClientRect();
              const to = pinned() ? top + part * (height - innerHeight) : scene.getBoundingClientRect().top - innerHeight * (0.8 - 0.7 * part);
              scrollTo({ top: scrollY + to, behavior: "instant" });
              await frame();
              await frame();
              const dock = document.querySelector(".dock")!.getBoundingClientRect().top;
              for (const element of stage.querySelectorAll<HTMLElement>(".line__text, .stage__scene *")) {
                // The street goes on behind its frame, a film's edges are empty, and a
                // digit that is rounded off falls out of the window.
                if (element.closest(".film, .captcha__street > *, .rounded b, .visually-hidden") || element.parentElement!.closest("svg")) continue;
                const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
                const { opacity, visibility } = getComputedStyle(element);
                // What is on its way is not there yet: a stamp in the air is as large as it is near.
                if (!width || !height || Number(opacity) < 1 || visibility === "hidden") continue;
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
