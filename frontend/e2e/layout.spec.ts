// The page at every width: what fits, what stays in view and where links lead.
import type { Locator, Page } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { projects } from "../src/content/projects.ts";
import { PERSON, SECTIONS } from "../src/content/site.ts";
import { contextWith, ENGLISH, expect, hydrated, LANGUAGES, PAGES, pagesOf, pixels, test, unfold } from "./support.ts";

const link = (page: Page, name: string) => page.locator(".dock").getByRole("link", { name, exact: true });
// Puts a section so far down the window: 0 is its upper edge.
const put = (page: Page, id: string, at: number) =>
  page.evaluate(([id, at]) => scrollBy({ top: document.getElementById(id)!.getBoundingClientRect().top - innerHeight * at, behavior: "instant" }), [
    id,
    at,
  ] as const);
const topOf = (page: Page, id: string) => page.evaluate((id) => document.getElementById(id)!.getBoundingClientRect().top, id);
const middle = async (part: Locator) => {
  const box = (await part.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

// 280 is a folded phone, 3840 a 4K screen. 900 and 1152 sit just above a
// breakpoint, where a layout has the least room.
for (const path of PAGES) {
  test(`${path} does not scroll sideways at any width, folded or not`, async ({ page }) => {
    await page.goto(path);
    await hydrated(page);
    for (const open of path.includes("/work/") ? [false, true] : [false]) {
      if (open) await unfold(page);
      for (const width of [280, 320, 390, 768, 900, 1024, 1152, 1440, 1920, 2560, 3840]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `at ${width}px`).toBeLessThanOrEqual(0);
      }
    }
  });
}

test("no text is smaller than 14px", async ({ page }) => {
  for (const path of ENGLISH) {
    await page.goto(path);
    await unfold(page);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((el) => !el.closest("svg, .visually-hidden, .honeypot") && [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()))
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 14)
        .map((el) => `${el.tagName.toLowerCase()}.${el.className} ${getComputedStyle(el).fontSize}`)
    );
    expect(small, path).toEqual([]);
  }
});

test("links within a page scroll and focus without putting a fragment in the address", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Contact" }).click();
  await expect(page.locator("#contact")).toBeInViewport();
  await expect(page.locator("#contact")).toBeFocused();
  expect(new URL(page.url()).hash).toBe("");

  await page.goto("/work/remindrai/");
  await hydrated(page);
  for (const [name, target] of [
    ["How it works", "#how"],
    ["Demo", "#demo"],
    ["Results", "#results"],
  ] as const) {
    await link(page, name).click();
    await expect(page.locator(`${target} h2`)).toBeInViewport();
    await expect(page.locator(target)).toBeFocused();
  }
  expect(new URL(page.url()).hash).toBe("");
});

// To glide past twenty windows is a blur and a wait (components/layout/InPageLinks.tsx).
test("a link to a part far away brings the page near it at once, and glides only the rest", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await page.evaluate(() => {
    const far: number[] = [];
    Object.assign(window, { far });
    const note = () => far.push(document.getElementById("about")!.getBoundingClientRect().top / innerHeight);
    const look = () => {
      if (scrollY) note();
      requestAnimationFrame(look);
    };
    look();
    // As the click has been answered: a slow browser may draw nothing on the way.
    addEventListener("click", note);
  });
  await link(page, "About").click();
  await expect(page.locator("#about")).toBeFocused();
  await expect.poll(() => topOf(page, "about")).toBeLessThan(20);
  const far = await page.evaluate(() => (window as unknown as { far: number[] }).far);
  expect(Math.max(...far)).toBeLessThan(1.5);
  // It was away from it, and came.
  expect(far.some((at) => at > 0.03)).toBe(true);
});

// A browser may scroll the page to keep in place what slid (scroll anchoring).
test("what moves in a part of the page does not move the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/", "/work/remindrai/"]) {
    await page.goto(path);
    await hydrated(page);
    // Everything that is loaded after the page has found its place.
    await expect(page.locator(".stage:not([style]), .line__text:not(:has(.visually-hidden))")).toHaveCount(0);
    const moved = await page.evaluate(async () => {
      const moved = [];
      for (const part of document.querySelectorAll("main > *")) {
        scrollTo({ top: scrollY + part.getBoundingClientRect().top, behavior: "instant" });
        const at = scrollY;
        for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
        if (Math.abs(scrollY - at) > 2) moved.push(`${part.id || part.className} by ${scrollY - at}`);
      }
      return moved;
    });
    expect(moved, path).toEqual([]);
  }
});

test("the page goes to its very end, whatever has played on the way", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await hydrated(page);
    const short = await page.evaluate(async () => {
      const frames = async () => {
        for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
      };
      for (const part of document.querySelectorAll("main > *")) {
        scrollTo({ top: scrollY + part.getBoundingClientRect().top, behavior: "instant" });
        await frames();
      }
      scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
      await frames();
      return document.documentElement.scrollHeight - innerHeight - scrollY;
    });
    expect(short, `${width}`).toBeLessThan(2);
  }
});

test("an address with a fragment opens at its section and loses the fragment", async ({ page }) => {
  await page.goto("/#contact");
  await hydrated(page);
  await expect(page.locator("#contact")).toBeInViewport();
  await expect.poll(() => new URL(page.url()).hash).toBe("");
});

test("the home page's sections follow SECTIONS, and the dock leads to each and marks it", async ({ page }) => {
  await page.goto("/");
  const ids = await page.locator("main > section.section").evaluateAll((sections) => sections.map((section) => section.id));
  expect(ids).toEqual(SECTIONS.map((section) => section.id));
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const { id, label } of SECTIONS) {
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: label }).click();
    await expect(page.locator(`#${id}`)).toBeInViewport();
    await expect(page.locator(".dock [aria-current]")).toHaveText(label);
  }
});

// What the dock leads to on each page, as it says it.
const waysOf = (path: string, { sections, words }: (typeof LANGUAGES)[number]["content"]) => {
  if (!path.includes("/work/")) return sections.map(({ label }) => label);
  const { all, demo, how, results, next } = words.ways;
  return [all, demo, how, results, next];
};

for (const { root, content } of LANGUAGES) {
  test(`the dock of ${root} and its case studies fits every window, each name in one line, a finger apart`, async ({ page }) => {
    for (const path of pagesOf(root)) {
      await page.goto(path);
      for (const [width, height] of [
        [280, 653],
        [320, 568],
        [359, 740],
        [360, 740],
        [390, 844],
        [430, 932],
        [640, 900],
        [767, 900],
        [768, 1024],
        [1023, 768],
        [1024, 768],
        [1440, 900],
        // A phone on its side.
        [568, 320],
        [667, 375],
        [844, 390],
      ] as const) {
        await page.setViewportSize({ width, height });
        const at = `${path} at ${width} by ${height}`;
        const look = () =>
          page.locator(".dock").evaluate((bar) => {
            const inside = [bar, ...bar.querySelectorAll(".glass")].every((pane) => {
              const { left, right } = pane.getBoundingClientRect();
              return left >= 0 && right <= innerWidth;
            });
            const seen = [...bar.querySelectorAll<HTMLElement>("nav a, .dock__own > *")].filter((link) => link.offsetWidth);
            const names = seen
              .filter((link) => link.closest("nav"))
              .map((link) => {
                const name = link.querySelector(".dock__name")!;
                const box = link.getBoundingClientRect();
                // What is next goes on, for a screen reader, with the project's title.
                const said = name.firstChild!;
                const text = document.createRange();
                text.selectNodeContents(said);
                const lines = new Set([...text.getClientRects()].map(({ top }) => Math.round(top))).size;
                const around = text.getBoundingClientRect();
                // A phone shows the icons, and a name over the one that is touched.
                const { position, opacity } = getComputedStyle(name);
                const label = name.getBoundingClientRect();
                const { display, opacity: strength } = getComputedStyle(link.querySelector("svg")!);
                const icon = display !== "none" && Number(strength) > 0;
                return {
                  says: said.textContent,
                  lines,
                  whole:
                    position === "absolute"
                      ? icon && opacity === "0" && label.left >= 0 && label.right <= innerWidth && label.bottom <= box.top
                      : !icon && around.left >= box.left && around.right <= box.right,
                };
              });
            return { inside, names, smallest: Math.min(...seen.flatMap(({ offsetWidth, offsetHeight }) => [offsetWidth, offsetHeight])) };
          });
        // Five do not fit on the narrowest: how it works comes straight after the demo.
        // (A browser whose scroll bar takes room counts what is left.)
        const narrow = await page.evaluate(() => matchMedia("(width < 22.5rem)").matches);
        const ways = waysOf(path, content).filter((_, i) => !narrow || !path.includes("/work/") || i !== 2);
        // It may take a moment to come to its new size.
        await expect.poll(look, at).toMatchObject({ inside: true, names: ways.map((says) => ({ says, lines: 1, whole: true })) });
        // Six of them in the width of a folded phone are a little closer.
        expect((await look()).smallest, at).toBeGreaterThanOrEqual(width < 320 ? 40 : 44);
      }
    }
  });
}

test("on a phone the dock says the name of what is touched, and of what the keyboard is on", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/remindrai/");
  const names = page.locator(".dock__name");
  const shown = () => names.evaluateAll((names) => names.filter((name) => getComputedStyle(name).opacity === "1").map((name) => name.textContent));
  expect(await shown()).toEqual([]);
  // Safari's Tab goes past links unless it is told not to, so the key only says how the visitor gets about.
  await page.keyboard.press("Tab");
  await page.locator(".dock__bar a").nth(1).focus();
  await expect.poll(shown).toEqual(["Demo"]);
  const { x, y } = await middle(link(page, "Results"));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect.poll(shown).toContain("Results");
});

test("on a case study the dock leads to all the work, to the parts of the project and to the next", async ({ page }) => {
  for (const { root, content } of LANGUAGES) {
    const path = `${root}work/llm-as-judge/`;
    await page.goto(path);
    const ways = page.locator(".dock__bar").getByRole("link");
    const next = content.projects.find(({ slug }) => slug === "fastapi-niche-assistant")!.title;
    const names = waysOf(path, content).with(-1, `${content.words.ways.next}: ${next}`);
    await expect(ways).toHaveCount(5);
    for (const [i, to] of [`${root}#work`, "#demo", "#how", "#results", `${root}work/fastapi-niche-assistant/`].entries()) {
      await expect(ways.nth(i)).toHaveAccessibleName(names[i]!);
      await expect(ways.nth(i)).toHaveAttribute("href", to);
    }
    await ways.first().click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(root);
    await expect(page.locator("#work h2")).toBeInViewport();
  }
});

for (const [path, top] of [
  ["/", "#top"],
  ["/work/remindrai/", "main"],
] as const) {
  test(`${path}: the way back to the top is there after half a window, leads there and takes the focus along`, async ({ page }) => {
    await page.goto(path);
    await hydrated(page);
    const up = link(page, en.words.up);
    const down = (windows: number) => page.evaluate((windows) => scrollTo({ top: innerHeight * windows, behavior: "instant" }), windows);
    await expect(up).toBeHidden();
    await down(0.45);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await expect(up).toBeHidden();
    await down(0.55);
    await expect(up).toBeVisible();
    await down(3);
    await up.click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator(top)).toBeFocused();
    await expect(up).toBeHidden();
    expect(new URL(page.url()).hash).toBe("");
  });
}

test("nothing focused or jumped to is under the dock", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await hydrated(page);
  const top = await page.locator(".dock").evaluate((dock) => dock.getBoundingClientRect().top);
  const topOf = async (link: Locator) => (await link.boundingBox())!.y;
  for (const link of await page.locator("main a:visible").all()) {
    await link.focus();
    // Where it comes to rest: WebKit loses its place when the focus goes on
    // while the page still moves, faster than a hand on the keyboard does.
    await expect
      .poll(
        async () => {
          const before = await topOf(link);
          await page.waitForTimeout(120);
          return before === (await topOf(link)) ? before : Infinity;
        },
        await link.innerText()
      )
      .toBeLessThan(top);
  }
});

test("a section's heading stays in view beside its content on a desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const head = page.locator("#work .section__head");
  const top = () => head.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  await page.evaluate(() => window.scrollTo({ top: document.getElementById("work")!.offsetTop + 400, behavior: "instant" }));
  const pinned = await top();
  await page.evaluate(() => window.scrollBy({ top: 600, behavior: "instant" }));
  expect(await top()).toBe(pinned);
  await expect(head).toBeInViewport();
});

// The measure is set in ch, and this face's "0" is wider than its average
// letter: a typical full line holds about 70 characters and the longest
// about 80 (82 in Chromium on Linux, which places glyphs a little
// differently). A 68ch measure gave 82 and 91, and the bounds sit between.
// It says how far the visitor has read, so its end is where they are looking. Moved
// by an animation it came a frame after the page, and shook (components/home/Experience.css).
test("the line beside the jobs ends at the same height of the window all the way through a scene", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  const line = page.locator(".career__read");
  const { x } = (await line.boundingBox())!;
  const scene = page.locator("#experience .stage").first();
  const colour = await line.evaluate((line) => getComputedStyle(line, "::after").backgroundColor);
  const length = await scene.evaluate((scene) => scene.getBoundingClientRect().height - innerHeight);
  expect(length).toBeGreaterThan(300);
  const ends: number[] = [];
  for (const part of [0, 0.13, 0.29, 0.5, 0.71, 0.87, 1]) {
    await scene.evaluate((scene, by) => scrollBy({ top: scene.getBoundingClientRect().top + by, behavior: "instant" }), length * part);
    const column = await pixels(page, { x: Math.ceil(x), y: 0, width: 1, height: 800 });
    ends.push(column.findLastIndex(([pixel]) => pixel === colour));
  }
  expect(Math.min(...ends)).toBeGreaterThan(200);
  expect(Math.max(...ends) - Math.min(...ends), `it ends at ${ends.join(", ")}`).toBeLessThanOrEqual(1);
  expect(await line.evaluate((line) => line.getAnimations({ subtree: true }).length)).toBe(0);
});

test("running text keeps its measure, about 70 to 80 characters a line", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/work/remindrai/");
  await unfold(page);
  // Every rendered line but each paragraph's last, counted glyph by glyph.
  const lines = await page.locator(".told > p").evaluateAll((paragraphs) =>
    paragraphs.flatMap((paragraph) => {
      const counts = new Map<number, number>();
      const range = document.createRange();
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (let i = 0; i < node.textContent!.length; i += 1) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const rect = range.getClientRects()[0];
          if (rect) counts.set(Math.round(rect.top), (counts.get(Math.round(rect.top)) ?? 0) + 1);
        }
      }
      return [...counts.values()].slice(0, -1);
    })
  );
  lines.sort((a, b) => a - b);
  const typical = lines[Math.floor(lines.length / 2)]!;
  expect(typical).toBeGreaterThan(55);
  expect(typical).toBeLessThanOrEqual(75);
  expect(lines[lines.length - 1]).toBeLessThanOrEqual(86);
});

test("a project's name leads to its case study, and its other links still lead to theirs", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const row = page.locator(".project").nth(1);
  await row.scrollIntoViewIfNeeded();
  // What a click at each point would reach.
  const linkAt = (selector: string) =>
    row.locator(selector).evaluate((element) => {
      const box = element.getBoundingClientRect();
      return (
        document
          .elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
          ?.closest("a")
          ?.getAttribute("href") ?? null
      );
    });
  const second = projects[1]!;
  expect(await linkAt(".project__title")).toBe(`/work/${second.slug}/`);
  expect(await linkAt(".link-row li:nth-child(2) a")).toBe(second.source.kind === "public" ? second.source.repository : null);
  expect(await linkAt(".project__body")).toBeNull();
  // One link to the case study in the row, not one on the name and another below it.
  await expect(row.locator(`a[href="/work/${second.slug}/"]`)).toHaveCount(1);
});

test("the resume and the facts are offered once, together, and not on the first screen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const brief = page.locator(".line--brief");
  for (const resume of Object.values(PERSON.resumes)) {
    await expect(page.locator(`a[href="${resume}"]:visible`)).toHaveCount(1);
    await expect(brief.locator(`a[href="${resume}"]`)).toBeVisible();
  }
  // The one in the page's own language comes first, and lies on top.
  await expect(brief.getByRole("link").first()).toHaveAttribute("href", PERSON.resumes.en);
  await page.goto("/it/");
  await expect(brief.getByRole("link").first()).toHaveAttribute("href", PERSON.resumes.it);
  await page.goto("/");
  for (const fact of [PERSON.status, PERSON.location, PERSON.workAuthorization]) await expect(brief.getByText(fact, { exact: true })).toBeVisible();
  await expect(page.getByText(PERSON.workAuthorization)).toHaveCount(1);
});

// Pixels from the middle of the dock's lens to the middle of one of its links, to
// the right of it. Both at the same moment, for the bar may be moving under them.
const lensFrom = (page: Page, name: string) =>
  link(page, name).evaluate((link) => {
    const [lens, on] = [link.parentElement!.querySelector(".dock__lens")!, link].map((part) => part.getBoundingClientRect());
    return lens!.left + lens!.width / 2 - (on!.left + on!.width / 2);
  });
const lensOff = async (page: Page, name: string) => Math.abs(await lensFrom(page, name));
// The names are all there and the bar stands still (components/layout/fold.ts).
const unfolded = (page: Page) =>
  expect.poll(() => page.locator(".dock").evaluate((dock) => getComputedStyle(dock).getPropertyValue("--open") || "1")).toMatch(/^1(\.0+)?$/);

// The lens is in step with the page, and a hand can move it (components/layout/lens.ts).
test("the dock's lens goes with the page, and drawn along the bar it leads to where it is let go", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".dock__lens")).toBeHidden();
  await put(page, "experience", 0);
  await expect(page.locator(".dock__lens")).toBeVisible();
  await expect.poll(() => lensOff(page, "Experience")).toBeLessThan(1.5);
  // Half way over to the next section it is on its way to the next name.
  await put(page, "work", 0.65);
  await expect.poll(() => lensFrom(page, "Experience")).toBeGreaterThan(5);
  expect(await lensFrom(page, "Work")).toBeLessThan(-5);

  await link(page, "Work").hover();
  await unfolded(page);
  await page.mouse.down();
  const last = await middle(link(page, "Contact"));
  await page.mouse.move(last.x, last.y, { steps: 8 });
  expect(await lensOff(page, "Contact")).toBeLessThan(1.5);
  await page.mouse.up();
  await expect(page.locator("#contact")).toBeFocused();
  await expect(page.locator(".dock [aria-current]")).toHaveText("Contact");
});

test("a press that is let go outside the dock lets go of its lens", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await put(page, "experience", 0);
  await expect(page.locator(".dock__lens")).toBeVisible();
  await link(page, "Work").hover();
  await unfolded(page);
  const { x, y } = await middle(link(page, "Work"));
  await page.mouse.down();
  await page.mouse.move(x, y - 300, { steps: 4 });
  await page.mouse.up();
  // Back over the bar with no button down.
  await link(page, "Contact").hover();
  await unfolded(page);
  const last = await middle(link(page, "Contact"));
  await page.mouse.move(last.x - 40, last.y, { steps: 5 });
  await expect(page.locator(".dock__lens")).not.toHaveAttribute("data-held");
  await expect.poll(() => lensOff(page, "Experience")).toBeLessThan(1.5);
});

// What is pressed answers before the page does, and is not left again on the way
// there (components/layout/lens.ts).
test("the dock's lens goes to what is pressed at once, and waits there for the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await put(page, "experience", 0);
  await expect(page.locator(".dock__lens")).toBeVisible();
  const at = await page.evaluate(() => scrollY);
  await link(page, "About").hover();
  await unfolded(page);
  await page.mouse.down();
  await expect.poll(() => lensOff(page, "About")).toBeLessThan(1.5);
  expect(await page.evaluate(() => scrollY)).toBe(at);
  await link(page, "About").evaluate((link) => {
    const lens = document.querySelector(".dock__lens")!;
    const strays = { most: 0 };
    Object.assign(window, { strays });
    const look = () => {
      const [glass, on] = [lens, link].map((part) => part.getBoundingClientRect());
      strays.most = Math.max(strays.most, Math.abs(glass!.left + glass!.width / 2 - (on!.left + on!.width / 2)));
      requestAnimationFrame(look);
    };
    look();
  });
  await page.mouse.up();
  await expect(page.locator("#about")).toBeFocused();
  await expect.poll(() => topOf(page, "about")).toBeLessThan(20);
  expect(await page.evaluate(() => (window as unknown as { strays: { most: number } }).strays.most)).toBeLessThan(1.5);
});

test("what is under the pointer comes up in the dock, and goes down when it leaves", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  const near = () => page.locator(".dock__bar a").evaluateAll((links) => links.map((link) => Number(getComputedStyle(link).getPropertyValue("--near") || 0)));
  const { x, y } = await middle(link(page, "Work"));
  let step = 0;
  await expect
    .poll(async () => {
      // Its script may come after the pointer, which then has to move once more.
      await page.mouse.move(x + (step++ % 2), y);
      return (await near())[1];
    })
    .toBeGreaterThan(0.95);
  const [before, , , far] = await near();
  expect(before).toBeLessThan(0.95);
  expect(far).toBe(0);
  await page.mouse.move(100, 100);
  await expect.poll(near).toEqual([0, 0, 0, 0]);
});

test("while the page is read the dock is icons, and says its names at the top, under a pointer and for the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/remindrai/");
  await hydrated(page);
  const seen = (part: string) => () =>
    page
      .locator(`.dock__bar a ${part}`)
      .evaluateAll((parts) => parts.map((part) => (getComputedStyle(part).display === "none" ? 0 : Number(getComputedStyle(part).opacity))));
  const [names, icons] = [seen(".dock__name"), seen(".dock__icon")];
  const [all, none] = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
  ];
  expect(await names()).toEqual(all);
  expect(await icons()).toEqual(none);
  const reading = async () => {
    await expect.poll(names).toEqual(none);
    await expect.poll(icons).toEqual(all);
  };
  await put(page, "how", 0);
  await reading();
  // Named all the same, for whoever has them read out, and as large as a finger.
  await expect(link(page, "Results")).toBeVisible();
  expect((await link(page, "Results").boundingBox())!.width).toBeGreaterThanOrEqual(44);

  // It grows round what the pointer rests on, which stays where it is.
  const { x, y } = await middle(link(page, "Results"));
  await page.mouse.move(x, y);
  await expect.poll(names).toEqual(all);
  await unfolded(page);
  expect(Math.abs((await middle(link(page, "Results"))).x - x)).toBeLessThan(2);
  await page.mouse.move(100, 100);
  await reading();
  // On what stands beside it nothing moves: it would run from the pointer.
  const world = page.getByRole("button", { name: en.words.theme });
  // The names are gone a little before the bar has come to rest.
  await expect
    .poll(async () => {
      const { x } = await middle(world);
      await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
      return Math.abs((await middle(world)).x - x);
    })
    .toBeLessThan(0.05);
  const at = await middle(world);
  await page.mouse.move(at.x, at.y - 200);
  await page.mouse.move(at.x, at.y);
  // Longer than a pointer has to rest on a name.
  await page.evaluate(() => new Promise((done) => setTimeout(done, 250)));
  expect(await names()).toEqual(none);
  expect((await middle(world)).x).toBeCloseTo(at.x, 0);
  await page.locator(".dock__bar a").first().focus();
  await page.keyboard.press("Tab");
  await expect.poll(names).toEqual(all);
});

test("on a case study the lens marks the film, how it works and the results", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/self-correcting-rag/");
  await hydrated(page);
  const lens = page.locator(".dock__lens");
  const marked = page.locator(".dock [aria-current]");
  // Before the film is in sight there is nothing to mark.
  await put(page, "at-a-glance", 0.6);
  await expect(page.locator("#at-a-glance h2")).toBeInViewport();
  await expect(lens).toBeHidden();
  await expect(marked).toHaveCount(0);
  for (const [id, name] of [
    ["demo", "Demo"],
    ["how", "How it works"],
    ["results", "Results"],
    // What it cannot do belongs to what came out of it.
    ["limits", "Results"],
  ] as const) {
    await put(page, id, 0.3);
    await expect(marked).toHaveText(name);
    await expect(lens).toBeVisible();
    // The lens is laid in whole pixels.
    await expect.poll(() => lensOff(page, name), id).toBeLessThan(1.5);
  }
});

test("on a phone without JavaScript every section is one tap away and every project is in the page", async ({ browser }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/");
  for (const { id, label } of SECTIONS) {
    await page.locator(".dock").getByRole("link", { name: label }).click();
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
  await expect(page.locator(".project")).toHaveCount(projects.length);
  await context.close();
});

test("beside the portrait, the greeting and the claim stand in the middle of the window", async ({ page }) => {
  for (const [width, height] of [
    [844, 390],
    // The same phone in Safari, which leaves out the notch and has its own bar.
    [750, 342],
    [667, 331],
    [1040, 768],
    [1440, 900],
    [1877, 866],
    [2560, 1300],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const copy = (await page.locator("h1").boundingBox())!;
    expect(Math.abs(copy.y + copy.height / 2 - height / 2), `${width}x${height}`).toBeLessThan(2);
    // The dock is over neither.
    expect(copy.y + copy.height, `${width}x${height}`).toBeLessThan((await page.getByRole("navigation").first().boundingBox())!.y);
  }
});
