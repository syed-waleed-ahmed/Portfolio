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

// To be driven past twenty windows is a blur and a wait (components/layout/glide.ts).
test("a part far away comes in by itself, and nothing that is between is seen", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await page.evaluate(() => {
    const far: number[] = [];
    const seen = new Set<string>();
    Object.assign(window, { far, seen });
    const parts = [...document.querySelectorAll<HTMLElement>("main > *")];
    const look = () => {
      const at = document.getElementById("about")!.getBoundingClientRect().top / innerHeight;
      far.push(at);
      // What was there at first may still be going.
      if (scrollY > innerHeight)
        for (const [i, part] of parts.entries()) {
          const { top } = part.getBoundingClientRect();
          // A scene reaches into what follows it with nothing but room.
          const bottom = parts[i + 1]?.getBoundingClientRect().top ?? innerHeight;
          if (bottom > 24 && top < innerHeight && Number(getComputedStyle(part).opacity) > 0) seen.add(part.id || part.className);
        }
      requestAnimationFrame(look);
    };
    look();
  });
  await link(page, "About").click();
  await expect(page.locator("#about")).toBeFocused();
  await expect.poll(() => topOf(page, "about").then((top) => Math.abs(top - 16))).toBeLessThan(2);
  const { far, seen } = await page.evaluate(() => {
    const { far, seen } = window as unknown as { far: number[]; seen: Set<string> };
    return { far, seen: [...seen] };
  });
  expect(seen).toEqual(["about"]);
  // It was seen to come, from under the window up to its place, and never past it.
  expect(far.some((at) => at > 0.05 && at < 1)).toBe(true);
  expect(Math.min(...far)).toBeGreaterThan(0);
  // Everything is there again once it has come.
  await expect.poll(() => page.locator("main > *").evaluateAll((parts) => parts.filter((part) => getComputedStyle(part).opacity !== "1").length)).toBe(0);
});

test("whatever else the visitor does ends the way to a part, and leaves nothing out", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await page.mouse.move(700, 300);
  for (const wait of [30, 180, 320]) {
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.evaluate(() => document.querySelector<HTMLElement>('.dock a[href="#contact"]')!.click());
    await page.waitForTimeout(wait);
    await page.mouse.wheel(0, 40);
    const at = () => page.evaluate(() => scrollY);
    await expect.poll(async () => (await at()) === (await page.waitForTimeout(120), await at())).toBe(true);
    expect(await page.locator("main > *").evaluateAll((parts) => parts.filter((part) => getComputedStyle(part).opacity !== "1").length), `${wait}`).toBe(0);
  }
});

// A browser may scroll the page to keep in place what slid (scroll anchoring).
test("what moves in a part of the page does not move the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/", "/work/remindrai/"]) {
    await page.goto(path);
    await hydrated(page);
    // Everything that is loaded after the page has found its place.
    await expect(page.locator(".stage__scene:not([style]), .line__text:not(:has(.visually-hidden))")).toHaveCount(0);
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
    // It begins with the first thing it says, and nothing is cut by the window's top.
    await expect
      .poll(() =>
        page
          .locator("main :is(h2, h3, p, li, .line)")
          .evaluateAll((parts) => parts.filter((part) => part.getBoundingClientRect().top < -1 && part.getBoundingClientRect().bottom > 2).length)
      )
      .toBe(0);
  }
});

// What the dock leads to on each page, as it says it.
const waysOf = (path: string, { sections, words }: (typeof LANGUAGES)[number]["content"]) => {
  if (!path.includes("/work/")) return sections.map(({ label }) => label);
  const { before, demo, how, results, next } = words.ways;
  const at = projects.findIndex(({ slug }) => path.includes(slug));
  return [demo, how, results, ...(at > 0 ? [before] : []), ...(at < projects.length - 1 ? [next] : [])];
};

for (const { root, content } of LANGUAGES) {
  test(`the dock of ${root} and its case studies fits every window, each name in one line, a finger apart`, async ({ page }) => {
    test.slow();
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
            const inside = [...bar.querySelectorAll(".glass")].every((pane) => {
              const { left, right } = pane.getBoundingClientRect();
              return getComputedStyle(pane).visibility === "hidden" || (left >= 0 && right <= innerWidth);
            });
            const seen = [...bar.querySelectorAll<HTMLElement>("nav a, .dock__own > *, .dock__home")].filter((link) => link.offsetWidth);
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
                // A phone shows the icons alone.
                const { position, clipPath } = getComputedStyle(name);
                const { display, opacity: strength } = getComputedStyle(link.querySelector("svg")!);
                const icon = display !== "none" && Number(strength) > 0;
                return {
                  says: said.textContent,
                  lines,
                  whole: position === "absolute" ? icon && clipPath === "inset(50%)" : !icon && around.left >= box.left && around.right <= box.right,
                };
              });
            return { inside, names, smallest: Math.min(...seen.flatMap(({ offsetWidth, offsetHeight }) => [offsetWidth, offsetHeight])) };
          });
        const ways = waysOf(path, content);
        // It may take a moment to come to its new size.
        await expect.poll(look, at).toMatchObject({ inside: true, names: ways.map((says) => ({ says, lines: 1, whole: true })) });
        // All of them are in the one row on the narrowest phones too, where they are a little closer.
        const homes = path === root ? 0 : 1;
        expect((await look()).smallest, at).toBeGreaterThanOrEqual(Math.min(44, Math.floor((width - 44 - homes * 16) / (ways.length + homes + 2))));
      }
    }
  });
}

// It is one row, and stays one while it is used.
test("nothing in the dock stands over or under its row, at rest, pressed or in the hand", async ({ page }) => {
  for (const [path, width, height] of [
    ["/", 1440, 900],
    ["/it/", 820, 1180],
    ["/", 390, 844],
    ["/it/work/remindrai/", 320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(path);
    await hydrated(page);
    await expect(page.locator(".dock__lens, .dock[data-folds]").first()).toBeAttached();
    await page.evaluate(() => scrollTo({ top: document.querySelector("[id='work'], [id='how']")!.getBoundingClientRect().top + scrollY, behavior: "instant" }));
    const lens = page.locator(".dock__lens");
    await expect(lens).toBeVisible();
    const out = () =>
      page.locator(".dock").evaluate((dock) => {
        const row = dock.querySelector(".dock__bar")!.getBoundingClientRect();
        return [...dock.querySelectorAll("*")]
          .filter((part) => {
            const { top, bottom, width } = part.getBoundingClientRect();
            return width > 1 && getComputedStyle(part).visibility !== "hidden" && (top < row.top - 1 || bottom > row.bottom + 1);
          })
          .map((part) => part.getAttribute("class") ?? part.tagName);
      });
    expect(await out(), path).toEqual([]);
    const read = page.locator(".dock__bar a[aria-current]");
    const { x, y } = await middle(read);
    await page.mouse.move(x, y);
    // It grows round the pointer first, where it was small.
    await expect(page.locator(".dock")).not.toHaveAttribute("data-small");
    await unfolded(page);
    const from = await middle(read);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.waitForTimeout(120);
    expect(await out(), `${path}, pressed`).toEqual([]);
    for (const step of [12, 24, 36]) {
      await page.mouse.move(from.x + step, from.y);
      expect(await out(), `${path}, in the hand`).toEqual([]);
    }
    await expect(lens).toHaveAttribute("data-held");
    await page.waitForTimeout(200);
    expect(await out(), `${path}, held`).toEqual([]);
    await page.mouse.up();
  }
});

test("every icon of the dock is there wherever the page stands", async ({ page }) => {
  for (const [path, width] of [
    ["/", 1440],
    ["/it/", 390],
    ["/work/llm-as-judge/", 1440],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(path);
    await hydrated(page);
    await expect(page.locator(".dock__bar a[style*=--lit]").first()).toBeAttached();
    const gone = await page.evaluate(async () => {
      const gone = new Set<string>();
      const icons = [...document.querySelectorAll<SVGElement>(".dock__bar .dock__icon")];
      for (let at = 0; at < document.documentElement.scrollHeight; at += 170) {
        scrollTo({ top: at, behavior: "instant" });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        // How large one is drawn: a scale that is no number leaves nothing of it.
        for (const icon of icons) if (!(icon.getBoundingClientRect().width > 15)) gone.add(`${icon.nextSibling!.textContent} at ${at}`);
      }
      return [...gone].slice(0, 5);
    });
    expect(gone, `${path} at ${width}px`).toEqual([]);
  }
});

// The line in the lens is how much has been read, and who has just come has read nothing.
test("a part is unread as the dock has brought it, and read at its end", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  const lens = page.locator(".dock__lens");
  await expect(page.locator(".dock[data-folds]")).toBeAttached();
  const read = () => lens.evaluate((lens) => Number(lens.style.getPropertyValue("--read")));
  for (const id of ["experience", "work", "about", "contact"]) {
    await page.evaluate(() => {
      const most = [0];
      Object.assign(window, { most });
      const lens = document.querySelector<HTMLElement>(".dock__lens")!;
      const look = () => {
        most.push(Number(lens.style.getPropertyValue("--read")));
        if (most.length < 400) requestAnimationFrame(look);
      };
      addEventListener("click", () => requestAnimationFrame(() => requestAnimationFrame(look)), { once: true });
    });
    await page.locator(`.dock__bar a[href="#${id}"]`).click();
    await expect.poll(() => topOf(page, id).then((top) => Math.abs(top - 16))).toBeLessThan(2);
    expect(await read(), id).toBeLessThan(0.02);
    // Nor was it full on the way there.
    expect(await page.evaluate(() => Math.max(...(window as unknown as { most: number[] }).most)), id).toBeLessThan(0.02);
  }
  const at = async (id: string, part: number) => {
    await page.evaluate(
      ([id, part]) => {
        const { top, height } = document.getElementById(id)!.getBoundingClientRect();
        scrollTo({ top: scrollY + top - 16 + part * (height + 16 - innerHeight * 0.55), behavior: "instant" });
      },
      [id, part] as const
    );
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return read();
  };
  // The last of the way there is a pixel or two, and the page is still being taken along it.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((done) => {
            const from = scrollY;
            setTimeout(() => done(scrollY - from), 150);
          })
      )
    )
    .toBe(0);
  // It grows all the way down, and less is read again on the way up.
  const down = [await at("about", 0.25), await at("about", 0.5), await at("about", 0.98)];
  expect(down[0]).toBeGreaterThan(0.2);
  expect(down[1]).toBeGreaterThan(down[0]! + 0.2);
  expect(down[2]).toBeGreaterThan(0.95);
  expect(await at("about", 0.25)).toBeCloseTo(down[0]!, 1);
});

test("on a case study the dock leads to the parts of the project and to the ones beside it", async ({ page }) => {
  for (const { root, content } of LANGUAGES) {
    const path = `${root}work/llm-as-judge/`;
    await page.goto(path);
    const ways = page.locator(".dock__bar").getByRole("link");
    const title = (slug: string) => content.projects.find((project) => project.slug === slug)!.title;
    const { before, next } = content.words.ways;
    const names = waysOf(path, content)
      .with(-2, `${before}: ${title("self-correcting-rag")}`)
      .with(-1, `${next}: ${title("fastapi-niche-assistant")}`);
    await expect(ways).toHaveCount(5);
    const [one, other] = ["self-correcting-rag", "fastapi-niche-assistant"].map((slug) => `${root}work/${slug}/`);
    for (const [i, to] of ["#demo", "#how", "#results", one!, other!].entries()) {
      await expect(ways.nth(i)).toHaveAccessibleName(names[i]!);
      await expect(ways.nth(i)).toHaveAttribute("href", to);
    }
  }
});

test("away from the home page a pane of its own leads back there, beside the bar and as high", async ({ page }) => {
  for (const { root, content } of LANGUAGES) {
    await page.goto(root);
    await expect(page.locator(".dock__home")).toHaveCount(0);
    for (const path of [`${root}work/remindrai/`, `${root}no-such-page`]) {
      for (const [width, height] of [
        [1440, 900],
        [320, 568],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        const [drop, bar] = await page
          .locator(".dock__home, .dock__bar")
          .evaluateAll((panes) => panes.map((pane) => pane.getBoundingClientRect().toJSON() as DOMRect));
        expect(drop!.height, `${path} at ${width}`).toBeCloseTo(bar!.height, 0);
        expect(drop!.top).toBeCloseTo(bar!.top, 0);
        expect(bar!.left - drop!.right, `${path} at ${width}`).toBeGreaterThanOrEqual(4);
        if (width > 1000) expect(drop!.width).toBeCloseTo(drop!.height, 0);
      }
      const home = page.locator(".dock").getByRole("link", { name: content.words.ways.home, exact: true });
      await home.click();
      await expect(page).toHaveURL(new RegExp(`:\\d+${root}$`));
    }
  }
});

// The pane with the theme and the language does not grow as the bar does, and answers all the same.
test("a light in the pane with the theme and the language goes with the pointer from one to the other", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  await expect(page.locator(".dock[data-folds]")).toBeAttached();
  const light = page.locator(".dock__light");
  const lies = () =>
    light.evaluate((light) => {
      const { left, right } = light.getBoundingClientRect();
      const on = [...light.parentElement!.querySelectorAll("a, button")].findIndex((key) => {
        const { x, width } = key.getBoundingClientRect();
        return Math.abs(x - left) < 1 && Math.abs(x + width - right) < 1;
      });
      return { on, strong: Number(getComputedStyle(light).opacity) };
    });
  const pane = (await page.locator(".dock__own").boundingBox())!;
  expect(await lies()).toMatchObject({ strong: 0 });
  await page.locator(".dock__own button").hover();
  await expect.poll(lies).toEqual({ on: 0, strong: 1 });
  await page.locator(".dock__own a").hover();
  await expect.poll(lies).toEqual({ on: 1, strong: 1 });
  expect(await page.locator(".dock__own").boundingBox()).toEqual(pane);
  await page.mouse.move(700, 300);
  await expect.poll(lies).toMatchObject({ strong: 0 });
});

// Whoever presses one key of the dock and then another means the last one, and at once.
test("keys of the dock pressed one right after the other are all answered, and the last one is where the page ends", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/llm-as-judge/");
  await hydrated(page);
  await expect(page.locator(".dock__lens[data-on], .dock[data-folds]").first()).toBeAttached();
  await page.evaluate(() => {
    const went: number[] = [];
    Object.assign(window, { went });
    let last = scrollY;
    const look = () => {
      const by = scrollY - last;
      last = scrollY;
      // What is between two far parts is left out in one step (glide.ts).
      if (Math.abs(by) > 1 && Math.sign(by) !== Math.sign(went.at(-1) ?? 0)) went.push(by);
      requestAnimationFrame(look);
    };
    look();
  });
  const order = ["results", "how", "results", "demo", "how"];
  for (const id of order) {
    await page.locator(`.dock__bar a[href="#${id}"]`).click();
    await page.waitForTimeout(70);
  }
  await expect(page.locator("#how")).toBeFocused();
  await expect.poll(() => topOf(page, "how").then((top) => Math.abs(top - 16))).toBeLessThan(3);
  await expect(page.locator('.dock__bar a[href="#how"]')).toHaveAttribute("aria-current", "true");
  // It turned round no more often than it was told to: nothing pulled it about.
  expect(await page.evaluate(() => (window as unknown as { went: number[] }).went.length)).toBeLessThanOrEqual(order.length);
});

// All of the ways round the site are in one place. A project's name leads to its
// page too: that is the way there without the script.
test("no link outside the dock leads about the site but a project's own name", async ({ page }) => {
  for (const path of [...PAGES, "/no-such-page", "/it/no-such-page"]) {
    await page.goto(path);
    const others = await page.locator("a[href]:not(.dock a, .skip-link, .project__title a)").evaluateAll((links) =>
      links
        .map((link) => link as HTMLAnchorElement)
        .filter(({ origin, pathname, protocol }) => protocol.startsWith("http") && origin === location.origin && !pathname.startsWith("/assets/"))
        .map((link) => link.href)
    );
    expect(others, path).toEqual([]);
  }
});

for (const { root, content } of LANGUAGES) {
  test(`${root}: the project being read has its way on in the dock, in every window`, async ({ page }) => {
    test.slow();
    await page.goto(root);
    await hydrated(page);
    const pane = page.locator(".dock__on");
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [820, 1180],
      [844, 390],
      [1024, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await put(page, "experience", 0);
      await expect(pane, `at ${width} by ${height}`).toBeHidden();
      for (const [i, { slug, title }] of content.projects.entries()) {
        await page
          .locator(".project")
          .nth(i)
          .evaluate((card) => scrollBy({ top: card.getBoundingClientRect().top - innerHeight * 0.3, behavior: "instant" }));
        const at = `${title} at ${width} by ${height}`;
        await expect(pane, at).toBeVisible();
        await expect(pane, at).toHaveAttribute("href", `${root}work/${slug}/`);
        await expect(pane, at).toHaveAccessibleName(`${content.words.work.caseStudy} ${title}`);
        await expect
          .poll(
            () =>
              page.locator(".dock").evaluate((dock) => {
                const boxes = [...dock.children]
                  .filter((pane) => getComputedStyle(pane).visibility !== "hidden")
                  .map((pane) => pane.getBoundingClientRect())
                  .filter(({ width }) => width);
                const over = boxes.some((a, i) =>
                  boxes.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
                );
                const [left, right] = [Math.min(...boxes.map(({ left }) => left)), Math.max(...boxes.map(({ right }) => right))];
                return {
                  over,
                  inside: left >= 0 && right <= innerWidth,
                  // All of them in one row, and that in the middle of the window.
                  rows: new Set(boxes.map(({ top }) => Math.round(top))).size,
                  middle: Math.abs(left + right - document.documentElement.clientWidth) < 3,
                };
              }),
            at
          )
          .toEqual({ over: false, inside: true, rows: 1, middle: true });
      }
      await put(page, "about", 0);
      await expect(pane, `at ${width} by ${height}`).toBeHidden();
    }
    await put(page, "work", 0);
    await page
      .locator(".project")
      .nth(2)
      .evaluate((card) => scrollBy({ top: card.getBoundingClientRect().top - innerHeight * 0.3, behavior: "instant" }));
    await pane.click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`${root}work/${content.projects[2]!.slug}/`);
  });
}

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
  expect(await linkAt(".link-row li:first-child a")).toBe(second.source.kind === "public" ? second.source.repository : null);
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

// Under a pointer nothing leaves its line, and the glass is glass: a name for the
// change of pages would cut it off from the page behind it (public/before.js).
test("the names in the dock stay in one line under a pointer, and its glass sees the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await hydrated(page);
  const boxes = () =>
    page
      .locator(".dock__name")
      .evaluateAll((names) => names.map((name) => name.getBoundingClientRect()).map(({ top, width }) => [top, width].map((side) => Math.round(side * 10))));
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  // The bar gives each name its width once it is there (fold.ts).
  await expect(page.locator(".dock[data-folds]")).toBeAttached();
  const before = await boxes();
  expect(new Set(before.map(([top]) => top)).size).toBe(1);
  for (const { label } of en.sections) {
    await link(page, label).hover();
    await page.waitForTimeout(250);
    expect(await boxes()).toEqual(before);
  }
  await expect(page.locator(".dock")).toHaveCSS("view-transition-name", "none");
  await page.locator('.project__title a[href="/work/llm-as-judge/"]').click();
  await expect(page).toHaveURL(/\/work\//);
  await hydrated(page);
  await expect(page.locator("html")).not.toHaveAttribute("data-turns");
  await page.goBack();
  await hydrated(page);
  await expect(page.locator("html")).not.toHaveAttribute("data-turns");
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
    [1, 1, 1, 1],
    [0, 0, 0, 0],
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
