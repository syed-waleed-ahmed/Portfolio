// What moves: that it ends by itself, that it goes with the scroll and back with
// it, and that nobody who asked for less motion gets it.
import type { Page } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { contextWith, drawingsOf, drawsAnyway, expect, hasWebGL, hydrated, PAGES, test, unpainted } from "./support.ts";

const { brief, cup, endings, guess, turn } = en.words;
const { due } = en.words.scenes.remindrai;

// Puts the top of an element so far down the window: 0 is its upper edge.
const put = (page: Page, selector: string, at: number) =>
  page.evaluate(([selector, at]) => scrollBy({ top: document.querySelector(selector)!.getBoundingClientRect().top - innerHeight * at, behavior: "instant" }), [
    selector,
    at,
  ] as const);
const toEnd = (page: Page) => page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));

// The milliseconds until what is read has changed for the last time.
async function rests(read: () => Promise<unknown>) {
  const start = Date.now();
  let [seen, changed] = [await read(), start];
  while (Date.now() - changed < 600) {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const now = await read();
    if (now !== seen) [seen, changed] = [now, Date.now()];
  }
  return changed - start;
}

// WCAG 2.2.2: past five seconds it would need a control to stop it.
test("a project's scene plays once and comes to rest within five seconds", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  const scene = page.locator(".plate").first();
  // Until it is seen it waits at its beginning.
  await expect(scene).not.toContainText(due);
  // By the page's own clock: a slow browser may take a while to begin.
  await scene.evaluate((plate) => {
    const changes: number[] = [];
    Object.assign(window, { changes });
    new MutationObserver(() => changes.push(performance.now())).observe(plate, { subtree: true, childList: true, characterData: true });
  });
  await scene.scrollIntoViewIfNeeded();
  await expect(scene).toContainText(due);
  const quiet = () => page.evaluate(() => performance.now() - (window as unknown as { changes: number[] }).changes.at(-1)!);
  await expect.poll(quiet).toBeGreaterThan(1500);
  const played = await page.evaluate(() => {
    const { changes } = window as unknown as { changes: number[] };
    return changes.at(-1)! - changes[0]!;
  });
  expect(played).toBeGreaterThan(1000);
  expect(played).toBeLessThan(5000);
  await expect(scene).toContainText(due);
});

// Every drawing of the code behind the page is one call, and it is drawn for as
// long as it moves.
test("the code behind the page rests within five seconds, and moves again with the pointer", async ({ page }) => {
  await drawsAnyway(page);
  const drawings = () => drawingsOf(page, "flow");
  const drawn = async () => (await drawings()).length;
  await page.goto("/work/llm-as-judge/");
  await hydrated(page);
  test.skip(!(await hasWebGL(page)), "this browser has no WebGL here");
  await expect.poll(drawn).toBeGreaterThan(0);
  await rests(drawn);
  const moved = await drawings();
  expect(moved.at(-1)! - moved[0]!).toBeLessThan(5000);
  const atRest = moved.length;
  await page.mouse.move(100, 300);
  await page.mouse.move(400, 420, { steps: 6 });
  await expect.poll(drawn).toBeGreaterThan(atRest);
});

// The lines of that code are the portrait (components/ui/rush.ts): it is not there
// until they have come, and once they have, both go on without each other.
test("the portrait is made once, of the code behind the page, and rests", async ({ page }) => {
  await drawsAnyway(page);
  await page.addInitScript(() => addEventListener("rushes", () => Object.assign(window, { rushed: performance.now() })));
  await page.goto("/");
  await hydrated(page);
  test.skip(!(await hasWebGL(page)), "this browser has no WebGL here");
  const portrait = async () => (await drawingsOf(page, "portrait")).length;
  await expect.poll(portrait).toBeGreaterThan(5);
  const rushed = await page.evaluate(() => (window as unknown as { rushed: number }).rushed);
  expect(rushed).toBeLessThanOrEqual((await drawingsOf(page, "portrait"))[0]!);
  // The background was awake for it.
  expect((await drawingsOf(page, "flow")).some((at) => at > rushed)).toBe(true);
  await rests(portrait);
  const made = await portrait();
  await page.evaluate(() => scrollBy({ top: 60, behavior: "instant" }));
  await page.waitForTimeout(300);
  expect(await portrait()).toBe(made);
});

test("with reduced motion the projects' scenes are still, and complete, and no line waits to be written", async ({ browser }) => {
  const context = await contextWith(browser, { reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await hydrated(page);
  const plate = page.locator(".plate").first();
  const before = await plate.textContent();
  await plate.scrollIntoViewIfNeeded();
  expect(await rests(() => plate.textContent())).toBe(0);
  expect(await plate.textContent()).toBe(before);
  expect(before).toContain(due);
  await expect(page.locator(".line__text").first()).toHaveText(`${guess.line.before} ${guess.line.right}`);
  await expect(page.locator(".line__letter, .caret--writes")).toHaveCount(0);
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "1");
  await context.close();
});

// A line is one state for each place of the page, which the caret comes to at
// the speed of a hand (components/home/caret.ts): down writes it, up takes it back.
test("the caret writes a line as it comes up the window, corrects itself, and unwrites it on the way back", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".stage--guess .caret--writes")).toBeAttached();
  const { line } = guess;
  const solid = (...text: string[]) => text.join("").replaceAll(" ", "");
  const { down, up, seen, blinks } = await page.evaluate(async () => {
    const text = document.querySelector<HTMLElement>(".stage--guess .line")!;
    const written = () => [...text.querySelectorAll("[data-on]")].map((letter) => letter.textContent).join("");
    const seen = new Set<string>();
    let blinks = 0;
    const caret = text.querySelector(".caret--writes")!;
    // It thinks for seven keystrokes before it takes a word back, which is no rest.
    const rest = async () => {
      let [was, since] = [written(), 0];
      while (since < 15) {
        await new Promise(requestAnimationFrame);
        const now = written();
        since = now === was && !document.querySelector("[data-comes]") ? since + 1 : 0;
        seen.add((was = now));
        if (text.matches("[data-writes]") && getComputedStyle(caret).animationName !== "none") blinks++;
      }
      return was;
    };
    const read = (at: number) => {
      scrollBy({ top: text.getBoundingClientRect().top - innerHeight * at, behavior: "instant" });
      return rest();
    };
    const places = [0.96, 0.9, 0.8, 0.7, 0.6, 0.5, 0.35];
    const down: string[] = [];
    for (const at of places) down.push(await read(at));
    const up: string[] = [];
    for (const at of places.toReversed()) up.unshift(await read(at));
    return { down, up, seen: [...seen], blinks };
  });
  expect(down[0]).toBe("");
  expect(seen).toContain(solid(line.before, line.wrong));
  expect(down.at(-1)).toBe(solid(line.before, line.right));
  expect(up).toEqual(down);
  // It blinks where it waits, not while it writes.
  expect(blinks).toBe(0);
  // For a screen reader the sentence is there from the start, and only as it is meant.
  await expect(page.locator(".stage--guess .line .visually-hidden")).toHaveText(`${line.before} ${line.right}`);
});

// A large window has the first line in it from the start, and nobody has come to
// it yet (components/home/caret.ts).
test("nothing is written on any page, in any window, before the page is scrolled", async ({ page }) => {
  for (const path of ["/", "/it/", "/work/remindrai/", "/work/llm-as-judge/"]) {
    await page.setViewportSize({ width: 1440, height: 2600 });
    await page.goto(path);
    const line = page.locator(".line").first();
    await expect(line.locator(".caret--writes")).toBeAttached();
    const written = () => page.locator(".line [data-on]").count();
    for (const [width, height] of [
      [1440, 2600],
      [2560, 1440],
      [1440, 900],
      [768, 1024],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      // Long enough for it to have begun.
      await page.evaluate(() => new Promise((done) => setTimeout(done, 250)));
      expect(await written(), `${path} at ${width} by ${height}`).toBe(0);
    }
    await line.evaluate((line) => scrollBy({ top: Math.max(innerHeight / 2, line.getBoundingClientRect().top - innerHeight * 0.4), behavior: "instant" }));
    await expect.poll(written, path).toBeGreaterThan(0);
  }
});

test("the resume rises with its line, and the caret waits behind the line before the form", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  const written = (selector: string) =>
    page.locator(`${selector} .line__text`).evaluate((text) => [...text.querySelectorAll("[data-on]")].map((letter) => letter.textContent).join(""));
  const solid = ({ before, right }: { before: string; right: string }) => (before + right).replaceAll(" ", "");
  await expect(page.locator(".line--brief .caret--writes")).toBeAttached();

  await put(page, ".line--brief", 0.94);
  await expect(page.locator(".sheet")).toHaveCount(2);
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "0");
  await put(page, ".line--brief", 0);
  await expect.poll(() => written(".line--brief")).toBe(solid(brief.line));
  for (const sheet of await page.locator(".sheet").all()) await expect(sheet).toHaveCSS("opacity", "1");

  const last = "main > .stage + .line:not(.line--brief)";
  await put(page, last, 0.95);
  await expect.poll(() => written(last)).toBe("");
  await put(page, "#contact", 0.3);
  await expect.poll(() => written(last)).toBe(solid(turn));
  // Behind the full stop, and not in the form: there it would look as if the
  // visitor were typing already.
  const caret = page.locator(`${last} .caret--writes`);
  await expect(caret).toHaveAttribute("data-rests");
  await expect(caret).toHaveAttribute("data-here");
  await expect(page.locator("#contact .caret")).toHaveCount(0);
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const) {
  test(`the caret of every line stands right behind its full stop at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await hydrated(page);
    await expect(page.locator(".ending .caret--writes")).toBeAttached();
    const lines = await page.evaluate(async () => {
      const seen = [];
      for (const line of document.querySelectorAll(".line:has(.caret--writes)")) {
        // What has gone by is written, and nobody has to watch it being done.
        scrollBy({ top: (line.closest(".stage") ?? line).getBoundingClientRect().bottom + 10, behavior: "instant" });
        const caret = line.querySelector(".caret--writes")!;
        do await new Promise(requestAnimationFrame);
        while (!caret.matches("[data-rests]:not([data-flies])") || line.getAnimations({ subtree: true }).some((one) => !(one instanceof CSSAnimation)));
        const [mark, stop] = [caret, [...line.querySelectorAll("[data-on]")].at(-1)!].map((one) => one.getBoundingClientRect());
        seen.push({
          line: line.querySelector(".line__text .visually-hidden")!.textContent,
          beside: Math.abs(mark!.left - stop!.right) < 4,
          level: mark!.top >= stop!.top && mark!.bottom <= stop!.bottom,
        });
      }
      return seen;
    });
    expect(lines.length).toBeGreaterThan(3);
    expect(lines).toEqual(lines.map(({ line }) => ({ line, beside: true, level: true })));
  });
}

// A caret that is no part of the text stands on a line of its own under a title
// that is balanced over two (components/ui/Caret.css).
test("on a phone the caret of every title stands at the end of its last line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [...PAGES, "/no-such-page/"]) {
    await page.goto(path);
    const astray = await page.locator("main .caret:not(.caret--writes)").evaluateAll((carets) => {
      // One of them may be on its way down to where it stands.
      for (const one of document.getAnimations()) one.cancel();
      return carets.flatMap((caret) => {
        const text = document.createRange();
        text.selectNodeContents(caret.previousSibling!);
        const last = [...text.getClientRects()].at(-1)!;
        const { left, right, top, bottom, width } = caret.getBoundingClientRect();
        const middle = (top + bottom) / 2;
        const fits = middle > last.top && middle < last.bottom && left >= last.right - 1 && left < last.right + width && right <= innerWidth;
        return fits ? [] : [caret.parentElement!.textContent];
      });
    });
    expect(astray, path).toEqual([]);
  }
});

test("the page that is not there has the caret behind its title", async ({ page }) => {
  await page.goto("/no-such-page/");
  await expect(page.locator("h1 .caret[data-here]")).toBeVisible();
});

// Every stop has a caret of its own, and the page has one: what is seen is the
// one it is at, or the one that is falling (components/ui/travel.ts). It only ever comes down: on the
// way up it drops out at the foot of the window and comes in again at its head.
for (const [path, stops] of [
  ["/", [".hero", "#experience", "#work", "#about"]],
  ["/work/llm-as-judge/", [".case__header", "#at-a-glance", "#demo", "#how", "#results", "#limits"]],
] as const) {
  test(`${path} has one caret, which comes down to every part the reader goes to, there and back`, async ({ page }) => {
    await page.goto(path);
    await hydrated(page);
    await expect(page.locator(".caret--writes").last()).toBeAttached();
    // Before anybody scrolls it is at the first.
    await expect(page.locator(`${stops[0]} .caret[data-here]`)).toHaveCount(1);
    await page.evaluate(() => {
      const seen = { most: 0, least: Infinity, rose: 0 };
      Object.assign(window, { seen });
      const height = new Map<Element, number>();
      const look = () => {
        const here = document.querySelectorAll(".caret[data-here]").length;
        seen.most = Math.max(seen.most, here);
        seen.least = Math.min(seen.least, here);
        for (const caret of document.querySelectorAll("[data-comes], .caret--falls")) {
          // Its foot: it is drawn long as it falls.
          const { bottom } = caret.getBoundingClientRect();
          seen.rose = Math.max(seen.rose, (height.get(caret) ?? bottom) - bottom);
          height.set(caret, bottom);
        }
        for (const caret of height.keys()) if (!caret.matches("[data-comes], .caret--falls")) height.delete(caret);
        requestAnimationFrame(look);
      };
      look();
    });
    for (const stop of [...stops, ...stops.toReversed()]) {
      await put(page, stop, 0.3);
      await expect(page.locator(".caret[data-here]")).toHaveCount(1);
      await expect(page.locator(`${stop} .caret[data-here]`)).toHaveCount(1);
      // It goes with the page: until it is down that must not be taken on.
      await expect(page.locator("[data-comes], .caret--falls, .caret--crumb")).toHaveCount(0);
    }
    const { rose, ...seen } = await page.evaluate(() => (window as unknown as { seen: { rose: number } }).seen);
    expect(seen).toEqual({ most: 1, least: 1 });
    expect(rose).toBeLessThan(2);
  });
}

// It stays where it was in the page, which the window may not reach any more once it
// is narrower: the page could then be drawn sideways (components/ui/Caret.css).
test("what comes off the caret as it falls makes the page no wider, and is gone once the window is turned", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".caret--writes").last()).toBeAttached();
  const wider = await page.evaluate(async () => {
    document.querySelector("#work")!.scrollIntoView({ block: "center", behavior: "instant" });
    let bits: HTMLElement[];
    do await new Promise(requestAnimationFrame);
    while (!(bits = [...document.querySelectorAll<HTMLElement>(".caret--crumb")]).length);
    for (const bit of bits) {
      for (const one of bit.getAnimations()) one.pause();
      bit.style.left = "3000px";
    }
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(wider).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".caret--crumb")).toHaveCount(0);
});

// What the page leaves out on its way (components/layout/glide.ts) the caret has
// never been to, and whoever is sent to a part is at the head of it, though the
// next line may be in the window already (components/ui/travel.ts).
test("a press in the dock brings the caret down on that part's title, once, and it goes on with the reader", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".ending .caret--writes")).toBeAttached();
  await page.evaluate(() => {
    const told = { stops: [] as string[], came: 0, wrote: 0 };
    Object.assign(window, { told });
    let was: Element | null = document.querySelector(".caret[data-here]");
    new MutationObserver((records) => {
      const here = document.querySelector(".caret[data-here]");
      if (here && here !== was) told.stops.push((was = here).closest("[id]")!.id);
      told.came += records.filter(({ target, attributeName }) => attributeName === "data-comes" && (target as Element).matches("[data-comes]")).length;
      told.wrote += records.filter(({ attributeName }) => attributeName === "data-on").length;
    }).observe(document.body, { subtree: true, attributeFilter: ["data-here", "data-comes", "data-on"] });
  });
  const told = () => page.evaluate(() => (window as unknown as { told: { stops: string[]; came: number; wrote: number } }).told);
  const title = page.locator("#experience .section__title > .caret");
  await page.locator('.dock a[href="#experience"]').click();
  await expect(title).toHaveAttribute("data-here");
  await expect(title).not.toHaveAttribute("data-comes");
  const line = page.locator("#experience .line").first();
  await rests(() => page.evaluate(() => scrollY));
  expect(await line.evaluate((line) => line.getBoundingClientRect().top / innerHeight)).toBeLessThan(0.95);
  await expect(title).toHaveAttribute("data-here");
  await expect(line.locator("[data-on]")).toHaveCount(0);
  expect(await told()).toMatchObject({ stops: ["experience-title"], came: 1 });

  await page.evaluate(() => scrollBy({ top: innerHeight * 0.2, behavior: "instant" }));
  await expect(line.locator(".caret")).toHaveAttribute("data-here");
  await expect.poll(() => line.locator("[data-on]").count()).toBeGreaterThan(5);
});

// A heading settles from noise that is wider and narrower than its words
// (components/ui/Decoded.tsx).
test("the caret does not shake behind a title that settles", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".caret--writes").last()).toBeAttached();
  const { places, titles } = await page.evaluate(async () => {
    const title = document.querySelector<HTMLElement>("#work .section__title")!;
    const caret = title.querySelector<HTMLElement>(".caret")!;
    const places = new Set<number>();
    const titles = new Set<string | null>();
    title.scrollIntoView({ block: "center", behavior: "instant" });
    // It has its name for a screen reader as long as it settles.
    do {
      await new Promise(requestAnimationFrame);
      titles.add(title.textContent);
      places.add(Math.round(caret.offsetLeft + (caret.offsetParent === title ? title.offsetLeft : 0)));
    } while (titles.size < 2 || title.ariaLabel);
    return { places: [...places], titles: titles.size };
  });
  expect(titles).toBeGreaterThan(1);
  expect(Math.max(...places) - Math.min(...places)).toBeLessThanOrEqual(1);
});

// It would seem to have been written by nobody.
test("a line that is seen being written has the caret in it, however fast the page goes on", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/llm-as-judge/");
  await hydrated(page);
  await expect(page.locator(".caret--writes").last()).toBeAttached();
  const alone = await page.evaluate(async () => {
    const lines = [...document.querySelectorAll(".line")].map((line) => ({ line, caret: line.querySelector<HTMLElement>(".caret--writes")!, had: 0 }));
    let alone = 0;
    let seen = 0;
    const end = document.documentElement.scrollHeight - innerHeight;
    while (scrollY < end - 1) {
      scrollBy({ top: 12, behavior: "instant" });
      await new Promise(requestAnimationFrame);
      for (const one of lines) {
        const { top, bottom } = one.line.getBoundingClientRect();
        const has = one.line.querySelectorAll("[data-on]").length;
        if (has > one.had && top < innerHeight && bottom > 0) {
          seen++;
          if (!one.caret.matches("[data-here]:not([data-comes])")) alone++;
        }
        one.had = has;
      }
    }
    return { alone, seen: seen > 20 };
  });
  expect(alone).toEqual({ alone: 0, seen: true });
});

// A wheel is taken along at a pace of the page's own (components/layout/pace.ts),
// and what it was turned too far must not have to be turned back first.
test("from the very bottom of the page the wheel goes up at once", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await toEnd(page);
  await page.mouse.move(400, 300);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 1200);
  const waited = page.evaluate(
    () =>
      new Promise<number>((done) => {
        const bottom = scrollY;
        addEventListener(
          "wheel",
          () => {
            let frames = 0;
            const look = () => (scrollY < bottom ? done(frames) : requestAnimationFrame(look), frames++);
            look();
          },
          { once: true }
        );
        Object.assign(window, { listening: true });
      })
  );
  await page.waitForFunction(() => "listening" in window);
  await page.mouse.wheel(0, -500);
  expect(await waited).toBeLessThanOrEqual(4);
  // And not by a jerk only.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)).toBeGreaterThan(250);
});

test("the wheel lets go of the page as soon as a key or a link moves it", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await put(page, "#experience", 0);
  const start = await page.evaluate(() => scrollY);
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 20);
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Experience" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#experience")).toBeFocused();
  await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - start)).toBeLessThan(40);
});

// A phone's browser paints its own bar in it.
test("the browser's bar has the colour of the ground the page has come to", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/remindrai/");
  await hydrated(page);
  const bars = () =>
    page.evaluate(() => {
      const paint = document.createElement("i");
      const bars = [...document.querySelectorAll<HTMLMetaElement>("meta[name='theme-color']")].map(({ content }) => {
        paint.style.color = "";
        paint.style.color = content;
        return paint.style.color;
      });
      return [...new Set([...bars, document.documentElement.style.backgroundColor])];
    });
  await expect.poll(async () => (await bars()).length).toBe(1);
  const [first] = await bars();
  // Slowly, as a finger does: the last steps to the next ground are too small to see.
  await page.evaluate(async () => {
    const next = document.querySelectorAll("[data-turn]")[0]!;
    while (next.getBoundingClientRect().top > 2) {
      scrollBy({ top: 12, behavior: "instant" });
      await new Promise(requestAnimationFrame);
    }
  });
  await expect.poll(async () => (await bars()).length).toBe(1);
  expect((await bars())[0]).not.toBe(first);
});

// Windows a second, over the time in which what is asked for holds. On a slow
// machine the page goes slower and leaves no picture out (components/layout/pace.ts),
// so the time is counted as the page counts it.
async function paceOf(page: Page, selector: string, at: number, while_: string) {
  await put(page, selector, at);
  await page.mouse.move(400, 300);
  await page.evaluate((while_) => {
    let [time, way, held, before, at] = [0, 0, 0, 0, 0];
    const look = (now: number) => {
      const holds = document.querySelector(while_) !== null;
      const passed = before && holds ? Math.min(1 / 45, (now - before) / 1000) : 0;
      // It takes a moment to come to another pace, each time anew. On a slow machine
      // a line is written too soon for all of it, and the next ones count as well.
      held = holds ? held + passed : 0;
      if (held > 0.5) {
        time += passed;
        way += passed && scrollY - at;
      }
      [before, at] = [holds ? now : 0, scrollY];
      if (time < 0.4) requestAnimationFrame(look);
      else Object.assign(window, { pace: way / innerHeight / time });
    };
    Object.assign(window, { pace: undefined });
    requestAnimationFrame(look);
  }, while_);
  // The page goes no further than half a window after the hand.
  const pace = () => page.evaluate(() => (window as unknown as { pace?: number }).pace);
  while ((await pace()) === undefined) await page.mouse.wheel(0, 300);
  return (await pace())!;
}

test("the wheel takes the page along slowly while a line is written", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".ending .caret--writes")).toBeAttached();
  await unpainted(page);
  const elsewhere = await paceOf(page, "#about", 0.9, "body");
  const writing = await paceOf(page, ".line", 0.98, ".line[data-writes]");
  expect(writing).toBeGreaterThan(0);
  expect(writing).toBeLessThan(0.7);
  expect(elsewhere).toBeGreaterThan(writing * 2);
});

for (const [path, ending] of [
  ["/", endings.home],
  ["/work/remindrai/", endings["case-study"]],
] as const) {
  test(`${path} ends on one line, and the caret falls into the net and is back beside it`, async ({ page }) => {
    await page.goto(path);
    await hydrated(page);
    const end = page.locator(".ending");
    await expect(end.locator(".caret--writes")).toBeAttached();
    await toEnd(page);
    const letters = end.locator(".line__letter[data-on]");
    await expect(letters).toHaveText([...(ending.before + ending.right).replaceAll(" ", "")]);
    await expect(end.locator(".caret[data-flies]")).toBeAttached();
    await expect(end.locator(".caret[data-here][data-rests]:not([data-flies])")).toBeVisible({ timeout: 15_000 });

    // A finger that draws on where the page ends sees it try again.
    await page.evaluate(() => {
      const touch = (type: string, clientY: number) => dispatchEvent(Object.assign(new Event(type), { touches: [{ clientY }] }));
      touch("touchstart", 500);
      touch("touchmove", 440);
    });
    await expect(end.locator(".caret[data-flies]")).toBeAttached();
    await expect(end.locator(".caret[data-flies]")).not.toBeAttached({ timeout: 15_000 });

    // In every window it is one line.
    for (const width of [320, 390, 640, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await toEnd(page); // the page has another height now
      const lines = () => letters.evaluateAll((letters) => new Set(letters.map((letter) => (letter as HTMLElement).offsetTop)).size);
      await expect.poll(lines, `at ${width}`).toBe(1);
    }

    // Scrolling back takes it back.
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect(letters).toHaveCount(0);
  });
}

test("the cup beside About is as full as what is left to read", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  const note = page.locator(".cup .aside");
  const read = async () => Number((await note.textContent())!.match(/(\d+)%/)![1]);
  // Who comes by the dock has read nothing of it yet.
  await page.locator('.dock a[href="#about"]').click();
  await expect(page.locator("#about")).toBeFocused();
  await expect.poll(() => page.locator("#about").evaluate((about) => about.getBoundingClientRect().top)).toBeLessThan(20);
  await expect(note).toHaveText(`${cup.name}: 100%. ${cup.says[0]}`);
  const seen = await page.evaluate(async () => {
    const [about, note] = [document.querySelector("#about")!, document.querySelector(".cup .aside")!];
    // Until its end is at the height where a reader looks.
    const length = about.getBoundingClientRect().height - innerHeight * 0.78;
    const levels: number[] = [];
    for (let i = 0; i <= 20; i++) {
      scrollBy({ top: about.getBoundingClientRect().top - innerHeight * 0.02 + (length * i) / 20, behavior: "instant" });
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      levels.push(Number(note.textContent!.match(/(\d+)%/)![1]));
    }
    return levels;
  });
  expect([seen[0], seen.at(-1)]).toEqual([100, 0]);
  expect(seen).toEqual(seen.toSorted((a, b) => b - a));
  expect(Math.abs(seen[10]! - 50), "half way").toBeLessThanOrEqual(10);
  await expect(note).toHaveText(`${cup.name}: 0%. ${cup.says.at(-1)}`);
  // Read again from the start, it is full again.
  await put(page, "#about", 0.3);
  await expect.poll(read).toBe(100);
});

// The page a visitor goes to is drawn over the one they leave, and on the way
// back away from it (public/before.js, styles/base.css). Chromium drops the
// transition with an error, and shows the page all the same, where the
// stylesheet stands too late in the head (scripts/prerender.mjs).
async function turning(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  await page.addInitScript(() => {
    addEventListener("pagereveal", (event) => Object.assign(window, { turned: Boolean(event.viewTransition), goes: [] as string[] }));
    // What it said is told once it says something else.
    new MutationObserver(() => {
      const { goes } = document.documentElement.dataset;
      if (goes) (window as unknown as { goes: string[] }).goes.push(goes);
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-goes"] });
  });
  // Which way it went, once it is there.
  const went = async (path: string) => {
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await hydrated(page);
    await expect(page.locator("html")).not.toHaveAttribute("data-goes");
    return page.evaluate(() => {
      const { turned, goes } = window as unknown as { turned: boolean; goes: string[] };
      return { turned, goes };
    });
  };
  return { errors, went };
}

test("a project comes on over the page, the next one over it, and the way back takes them off again", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "other browsers may change pages at once");
  const { errors, went } = await turning(page);
  const [on, back] = [
    { turned: true, goes: ["on"] },
    { turned: true, goes: ["back"] },
  ];
  await page.goto("/");
  await hydrated(page);
  // Each is a click on the page before, which must take it again by then.
  await page.locator('.project__title a[href="/work/llm-as-judge/"]').click();
  expect(await went("/work/llm-as-judge/")).toEqual(on);
  const next = page.locator(".dock a[rel=next]");
  const path = (await next.getAttribute("href"))!;
  await next.click();
  expect(await went(path)).toEqual(on);
  await page.goBack();
  expect(await went("/work/llm-as-judge/")).toEqual(back);
  await page.goForward();
  expect(await went(path)).toEqual(on);
  await page.locator(".dock a[rel=prev]").click();
  expect(await went("/work/llm-as-judge/")).toEqual(back);
  await page.locator(".dock__home").click();
  expect(await went("/")).toEqual(back);
  // The other language is the same page.
  await page.locator(".dock a[hreflang=it]").click();
  expect(await went("/it/")).toEqual({ turned: true, goes: [] });
  expect(errors).toEqual([]);
});

// The pictures it is drawn with wait for whatever the page does meanwhile.
test("while a page slides in its own script waits, and the page it leads back to is where it was left", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "other browsers may change pages at once");
  const { errors, went } = await turning(page);
  await page.addInitScript(() => {
    const busy = () => Object.keys(document.getElementById("root")?.firstElementChild ?? {}).some((key) => key.startsWith("__react"));
    addEventListener("pagereveal", (event) => {
      const seen: { busy: boolean; at: number }[] = [];
      Object.assign(window, { seen });
      let slides = Boolean(event.viewTransition);
      const look = () => {
        if (slides) seen.push({ busy: busy(), at: scrollY });
        if (slides) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      event.viewTransition?.finished.then(() => (slides = false));
    });
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: { busy: boolean; at: number }[] }).seen);
  await page.goto("/");
  await hydrated(page);
  await put(page, ".project:nth-of-type(3)", 0.2);
  const left = await page.evaluate(() => scrollY);
  await page.locator('.project__title a[href="/work/llm-as-judge/"]').click();
  await went("/work/llm-as-judge/");
  const there = await seen();
  expect(there.length).toBeGreaterThan(3);
  expect(there.filter(({ busy }) => busy)).toEqual([]);
  await page.goBack();
  await went("/");
  // From its first picture on, and not run down to from the top.
  const back = await seen();
  expect(Math.max(...back.map(({ at }) => at)) - Math.min(...back.slice(1).map(({ at }) => at))).toBeLessThan(3);
  expect(Math.abs((await page.evaluate(() => scrollY)) - left)).toBeLessThan(3);
  expect(errors).toEqual([]);
});

test("with reduced motion one page is there after the other at once", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "other browsers may change pages at once");
  const context = await contextWith(browser, { reducedMotion: "reduce" });
  const page = await context.newPage();
  const { errors, went } = await turning(page);
  await page.goto("/");
  await hydrated(page);
  await page.locator('.project__title a[href="/work/llm-as-judge/"]').click();
  expect(await went("/work/llm-as-judge/")).toEqual({ turned: false, goes: [] });
  expect(errors).toEqual([]);
  await context.close();
});
