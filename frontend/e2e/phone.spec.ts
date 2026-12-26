// The page under a finger. A phone scrolls without waiting for a script, so there
// nothing hangs on the scroll: what moves plays by itself once the page has
// brought it (byFinger in src/later.ts), and the dock makes way for the page.
import type { Page } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { drawingsOf, drawsAnyway, expect, hasWebGL, hydrated, test } from "./support.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const { guess } = en.words;
const by = (page: Page, distance: number, steps = 12) =>
  page.evaluate(
    async ([distance, steps]) => {
      document.body.dispatchEvent(new Event("touchmove", { bubbles: true }));
      for (let i = 0; i < steps; i++) {
        scrollBy({ top: distance / steps, behavior: "instant" });
        await new Promise(requestAnimationFrame);
      }
    },
    [distance, steps] as const
  );
// A finger takes the page until the top of an element is so far down the window.
const bring = async (page: Page, selector: string, at: number) =>
  by(page, await page.evaluate(([selector, at]) => document.querySelector(selector)!.getBoundingClientRect().top - innerHeight * at, [selector, at] as const));
const goes = (page: Page, selector: string) =>
  page.locator(`${selector} .stage__scene`).evaluate((scene) => Number((scene as HTMLElement).style.getPropertyValue("--go") || 1));
// Writes down how far a scene is, each time that changes, and when.
const note = (page: Page, selector: string) =>
  page.locator(`${selector} .stage__scene`).evaluate((scene) => {
    const noted: { go: number; at: number; live: boolean }[] = [];
    Object.assign(window, { noted });
    const film = scene.querySelector<HTMLElement>(".film");
    const look = () =>
      noted.push({ go: Number((scene as HTMLElement).style.getPropertyValue("--go")), at: performance.now(), live: Boolean(film && "live" in film.dataset) });
    new MutationObserver(look).observe(scene, { attributes: true, attributeFilter: ["style"] });
    if (film) new MutationObserver(look).observe(film, { attributes: true, attributeFilter: ["data-live"] });
  });
const noted = (page: Page) => page.evaluate(() => (window as unknown as { noted: { go: number; at: number; live: boolean }[] }).noted.splice(0));
const letters = (page: Page, selector: string) =>
  page.locator(selector).evaluate((line) => [...line.querySelectorAll("[data-on]")].map((letter) => letter.textContent).join(""));

const open = async (page: Page, path = "/") => {
  await page.goto(path);
  await hydrated(page);
  await expect(page.locator(".stage__scene:not([style])")).toHaveCount(0);
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
};

for (const path of ["/", "/it/work/remindrai/"]) {
  test(`no scene of ${path} holds the page where it is`, async ({ page }) => {
    await open(page, path);
    const pinned = await page.locator(".stage *").evaluateAll((parts) => parts.filter((part) => getComputedStyle(part).position === "sticky").length);
    expect(pinned).toBe(0);
    // Each is as high as what is in it.
    const high = await page.locator(".stage").evaluateAll((scenes) => scenes.map((scene) => scene.getBoundingClientRect().height / innerHeight));
    expect(Math.max(...high)).toBeLessThan(1.5);
  });
}

const interview = ".stage--interview";
// A finger on a scene, so far across it from 0 to 1, and so many pixels down.
const finger = (page: Page, selector: string, type: string, x: number, y = 100) =>
  page.locator(`${selector} .stage__scene`).evaluate(
    (scene, [type, x, y]) => {
      const { left, top, width } = scene.getBoundingClientRect();
      scene.firstElementChild!.dispatchEvent(
        new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 7, pointerType: "touch", clientX: left + width * x, clientY: top + y })
      );
    },
    [type, x, y] as const
  );
const ends = (page: Page, selector: string) => expect.poll(() => goes(page, selector), { timeout: 15_000 }).toBe(1);

test("a scene plays by itself each time it comes into the window, from either side, within five seconds", async ({ page }) => {
  test.slow();
  await open(page);
  expect(await goes(page, interview)).toBe(0);
  await note(page, interview);
  for (const away of [-1200, 1900]) {
    await bring(page, `${interview} .stage__scene`, 0.2);
    const at = await page.evaluate(() => scrollY);
    await ends(page, interview);
    const seen = await noted(page);
    const began = seen.find(({ go }) => go > 0)!.at;
    const took = seen.at(-1)!.at - began;
    expect(took).toBeGreaterThan(1000);
    expect(took).toBeLessThan(5000);
    // It only goes on, and the page stays where the finger has left it.
    expect(seen.map(({ go }) => go)).toEqual(seen.map(({ go }) => go).toSorted((a, b) => a - b));
    expect(await page.evaluate(() => scrollY)).toBe(at);
    // Half out of the window it stays as it ended, and is set back where nobody sees it.
    await by(page, Math.sign(away) * 300);
    expect(await goes(page, interview)).toBe(1);
    await by(page, away - Math.sign(away) * 300);
    await expect.poll(() => goes(page, interview)).toBe(0);
    await noted(page);
  }
});

test("a scene that a finger throws the page past is set back behind it", async ({ page }) => {
  await open(page);
  await bring(page, ".stage--guess .stage__scene", 0.4);
  await expect.poll(() => goes(page, ".stage--guess")).toBeGreaterThan(0);
  await by(page, 3000, 4);
  await expect.poll(() => goes(page, ".stage--guess")).toBe(0);
  await page.waitForTimeout(500);
  expect(await goes(page, ".stage--guess")).toBe(0);
});

test("a tap winds a scene back and plays it again", async ({ page }) => {
  await open(page);
  await bring(page, `${interview} .stage__scene`, 0.2);
  await ends(page, interview);
  await note(page, interview);
  await page.locator(`${interview} .interview__form`).tap();
  await expect.poll(() => goes(page, interview)).toBeLessThan(0.5);
  await ends(page, interview);
  const seen = (await noted(page)).map(({ go }) => go);
  // Back to its beginning in many pictures, and then on.
  const first = seen.indexOf(0);
  expect(first).toBeGreaterThan(3);
  expect(seen.slice(0, first)).toEqual(seen.slice(0, first).toSorted((a, b) => b - a));
  expect(seen.slice(first)).toEqual(seen.slice(first).toSorted((a, b) => a - b));
});

test("a finger drawn across a scene takes it along, and let go it plays to its end", async ({ page }) => {
  await open(page);
  await bring(page, `${interview} .stage__scene`, 0.2);
  await ends(page, interview);
  // Up and down is the page's business.
  await finger(page, interview, "pointerdown", 0.9, 300);
  await finger(page, interview, "pointermove", 0.88, 260);
  await finger(page, interview, "pointercancel", 0.88, 260);
  await page.waitForTimeout(200);
  expect(await goes(page, interview)).toBe(1);

  await finger(page, interview, "pointerdown", 0.9);
  for (let x = 0.85; x > 0.3; x -= 0.05) await finger(page, interview, "pointermove", x);
  await expect.poll(() => goes(page, interview)).toBeLessThan(0.5);
  // It waits under the finger, and goes with it.
  await page.waitForTimeout(400);
  const held = await goes(page, interview);
  await page.waitForTimeout(300);
  expect(await goes(page, interview)).toBeCloseTo(held, 2);
  expect(held).toBeGreaterThan(0.05);
  await finger(page, interview, "pointermove", 0.5);
  await expect.poll(() => goes(page, interview)).toBeGreaterThan(held + 0.1);
  await finger(page, interview, "pointerup", 0.5);
  await ends(page, interview);
});

test("a finger that begins on a scene scrolls the page up and down, and not to the side", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium takes a finger from a test");
  await open(page);
  await bring(page, `${interview} .stage__scene`, 0.2);
  await ends(page, interview);
  const cdp = await page.context().newCDPSession(page);
  // Where the page has come to rest: a slow machine still brings it the last
  // few pixels of a finger that has let go.
  const rests = () =>
    page.evaluate(async () => {
      for (let at = -1; at !== scrollY;) {
        at = scrollY;
        await new Promise((then) => setTimeout(then, 250));
      }
      return scrollY;
    });
  const draw = async (dx: number, dy: number) => {
    const at = await rests();
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", part: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 200 + dx * part, y: 450 + dy * part }] });
    await touch("touchStart", 0);
    for (let i = 1; i <= 12; i++) {
      await touch("touchMove", i / 12);
      await page.waitForTimeout(16);
    }
    const go = await goes(page, interview);
    await touch("touchEnd", 1);
    return { moved: Math.abs((await rests()) - at), go };
  };
  const up = await draw(12, -150);
  expect(up.moved).toBeGreaterThan(80);
  expect(up.go).toBe(1);
  const across = await draw(-150, 12);
  expect(across.moved).toBeLessThan(2);
  expect(across.go).toBeLessThan(0.9);
});

test("the first scene of a case study plays on a large screen, where it is in the window from the start", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await open(page, "/work/remindrai/");
  const scene = ".stage--shown";
  expect(await page.locator(`${scene} .stage__scene`).evaluate((scene) => scene.getBoundingClientRect().top / innerHeight)).toBeLessThan(1);
  await note(page, scene);
  await by(page, 500);
  await ends(page, scene);
  expect((await noted(page)).filter(({ go }) => go > 0 && go < 1).length).toBeGreaterThan(5);
});

test("a line is written to its end, wherever the finger has stopped the page", async ({ page }) => {
  await open(page);
  await expect(page.locator(".stage--guess .caret--writes")).toBeAttached();
  await bring(page, ".stage--guess .line", 0.85);
  await expect.poll(() => letters(page, ".stage--guess .line"), { timeout: 15_000 }).toBe(`${guess.line.before}${guess.line.right}`.replaceAll(" ", ""));
  // One caret, and it has come to rest in its place.
  await expect(page.locator(".caret--falls, [data-comes]")).toHaveCount(0);
  await expect(page.locator(".caret[data-here]")).toHaveCount(1);
});

test("the code is behind the top of the page only, and is there again when the page is", async ({ page }) => {
  await drawsAnyway(page);
  await open(page);
  const code = page.locator("canvas.flow");
  test.skip(!(await hasWebGL(page)), "this browser has no WebGL here");
  await expect(code).toHaveAttribute("data-live");
  await by(page, 900);
  await expect(code).toHaveAttribute("data-away");
  await expect(code).toHaveCSS("opacity", "0");
  const drawn = async () => (await drawingsOf(page, "flow")).length;
  const before = await drawn();
  await by(page, 600);
  expect(await drawn()).toBe(before);
  await by(page, -2000);
  await expect(code).not.toHaveAttribute("data-away");
  await expect(code).toHaveCSS("opacity", "1");
});

const dominoes = ".stage:has(img[src*=dominoes])";
const film = /dominoes-(?!still)[^/]*\.webp$/;

test("a film that comes late over a slow line waits until its scene has ended, and plays the next time", async ({ page }) => {
  test.slow();
  let letGo = () => {};
  const waits = new Promise<void>((resolve) => (letGo = resolve));
  await page.route(film, async (route) => {
    await waits;
    await route.continue();
  });
  await open(page);
  test.skip(!(await hasWebGL(page)), "this browser has no WebGL here");
  await note(page, dominoes);
  await by(page, await page.locator(`${dominoes} .stage__scene`).evaluate((scene) => scene.getBoundingClientRect().top - innerHeight * 0.3), 60);
  // It does not wait for it for long, and what stands there is its last picture.
  await expect.poll(() => goes(page, dominoes)).toBeGreaterThan(0);
  await expect(page.locator(`${dominoes} img`)).toBeVisible();
  // It comes while a finger holds the scene half way, and is not seen until that is over.
  await finger(page, dominoes, "pointerdown", 0.2);
  for (const x of [0.3, 0.4, 0.5, 0.6]) await finger(page, dominoes, "pointermove", x);
  letGo();
  await page.waitForTimeout(4000);
  await expect(page.locator(`${dominoes} .film`)).not.toHaveAttribute("data-live");
  await finger(page, dominoes, "pointerup", 0.6);
  await expect(page.locator(`${dominoes} .film`)).toHaveAttribute("data-live", "true", { timeout: 15_000 });
  const seen = await noted(page);
  expect(seen.filter(({ go, live }) => live && go < 1)).toEqual([]);
  await page.locator(`${dominoes} .steps`).tap();
  await expect.poll(() => goes(page, dominoes)).toBeLessThan(0.5);
  await ends(page, dominoes);
  expect((await noted(page)).every(({ live }) => live)).toBe(true);
});

test("a scene plays without its film where the visitor saves data, and does not ask for it", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
  const asked: string[] = [];
  page.on("request", (request) => {
    if (film.test(request.url())) asked.push(request.url());
  });
  await open(page);
  await by(page, await page.locator(`${dominoes} .stage__scene`).evaluate((scene) => scene.getBoundingClientRect().top - innerHeight * 0.3), 60);
  await ends(page, dominoes);
  await expect(page.locator(`${dominoes} img`)).toBeVisible();
  expect(asked).toEqual([]);
});

// A phone's browser takes its bars away as the page moves, and brings them back.
test("the page is not pushed about when the browser's own bars come and go", async ({ page }) => {
  await open(page);
  const anchors = () => page.evaluate(() => document.documentElement.style.overflowAnchor);
  await by(page, 1500);
  expect(await anchors()).toBe("none");
  await page.setViewportSize({ width: 390, height: 760 });
  await expect.poll(() => page.evaluate(() => innerHeight)).toBe(760);
  expect(await anchors()).toBe("none");
  // Turned, it may hold on to its place, until it scrolls again, which it may do by itself.
  await page.evaluate(() => {
    const { style } = document.documentElement;
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => seen.push(style.overflowAnchor)).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    addEventListener("resize", () => seen.push(style.overflowAnchor));
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toContain("");
});

test("the dock is small while a finger takes the page down, and whole on the way up", async ({ page }) => {
  await open(page);
  const dock = page.locator(".dock");
  const seen = () =>
    page
      .locator(".dock__bar a")
      .evaluateAll((links) => links.filter((link) => (link as HTMLElement).offsetWidth > 40).map((link) => link.querySelector(".dock__name")!.textContent));
  const all = en.sections.map(({ label }) => label);
  expect(await seen()).toEqual(all);
  await bring(page, "#experience", 0.2);
  await by(page, 300);
  await expect(dock).toHaveAttribute("data-small");
  await expect.poll(seen).toEqual(["Experience"]);
  // As large as a finger, with the lens on it, and in the middle of the window with the rest.
  await expect
    .poll(() =>
      dock.evaluate((dock) => {
        const [lens, link] = [".dock__lens", "[aria-current]"].map((part) => dock.querySelector<HTMLElement>(part)!);
        const panes = [...dock.children].filter((pane) => getComputedStyle(pane).visibility !== "hidden").map((pane) => pane.getBoundingClientRect());
        const [left, right] = [Math.min(...panes.map(({ left }) => left)), Math.max(...panes.map(({ right }) => right))];
        return (
          Math.abs(lens!.offsetLeft - link!.offsetLeft) +
          Math.abs(lens!.offsetWidth - link!.offsetWidth) +
          Math.abs(left - (document.documentElement.clientWidth - right))
        );
      })
    )
    .toBeLessThan(3);
  await by(page, -100);
  await expect(dock).not.toHaveAttribute("data-small");
  await expect.poll(seen).toEqual(all);

  // The first press opens it and leads nowhere, the next one leads on.
  await by(page, 300);
  await expect.poll(seen).toEqual(["Experience"]);
  const at = await page.evaluate(() => scrollY);
  await page.locator(".dock [aria-current]").tap();
  await expect.poll(seen).toEqual(all);
  expect(await page.evaluate(() => scrollY)).toBe(at);
  await page.locator(".dock__bar a", { hasText: "Contact" }).tap();
  await expect(page.locator("#contact")).toBeFocused();
  // It has stayed open on the way there, until the finger is on the page again.
  expect(await seen()).toEqual(all);
});

test("on the small dock the theme and the language stay under the finger", async ({ page }) => {
  await open(page);
  await bring(page, "#work", 0.1);
  await by(page, 200);
  await expect(page.locator(".dock")).toHaveAttribute("data-small");
  const world = page.getByRole("button", { name: en.words.theme });
  await expect.poll(async () => (await world.boundingBox())!.x === (await page.waitForTimeout(80), (await world.boundingBox())!.x)).toBe(true);
  const before = await world.boundingBox();
  const theme = () => page.locator("html").getAttribute("data-theme");
  const was = await theme();
  await world.tap();
  await expect.poll(theme).not.toBe(was);
  expect(await world.boundingBox()).toEqual(before);
});
