// The case studies: their five parts, what is folded into them, and the film of
// each project in use.
import type { Page } from "@playwright/test";
import { projects } from "../src/content/projects.ts";
import { axe, contextWith, expect, hydrated, LANGUAGES, test, unfold, violations } from "./support.ts";

// The films' plans (scripts/gen-demos.mjs), which have no types.
type Plan = Record<"en" | "it", { steps: string[] }>;
const { films } = (await import(new URL("../scripts/demos/films.js", import.meta.url).href)) as { films: Record<string, Plan> };

const STUDIES = LANGUAGES.flatMap(({ root, content }) => content.projects.map((project) => ({ path: `${root}work/${project.slug}/`, project, content })));
const PARTS = ["at-a-glance", "demo", "how", "results", "limits"];

const film = (page: Page) => page.locator("#demo a.demo");

for (const { path, project, content } of STUDIES) {
  const { locale, words } = content;

  test(`${path} has its parts in their order, each under its heading, with a scene after the facts and one after the explanation`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(project.title);
    const { glance, use, how, results, limits } = words.study;
    expect(await page.locator("main section").evaluateAll((sections) => sections.map(({ id }) => id))).toEqual(PARTS);
    await expect(page.locator("main section h2")).toHaveText([glance, use, how, results, limits]);
    for (const [i, id] of PARTS.entries()) await expect(page.locator(`#${id}`)).toHaveAccessibleName([glance, use, how, results, limits][i]!);
    // The film of the project comes first; a scene of what it does, once that is explained.
    await expect(page.locator(".case__header + .stage--shown + #at-a-glance")).toHaveCount(1);
    await expect(page.locator("#how + .stage + #results")).toHaveCount(1);
    await expect(page.locator(".glance dt")).toHaveText(Object.values(words.study.parts));
    const ld = await page.locator('script[type="application/ld+json"]').textContent();
    expect(JSON.parse(ld!)["@graph"][0]["@type"]).toBe("TechArticle");
  });

  test(`${path} folds away what is under the hood, and names every drawing in it`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("details")).toHaveCount(2);
    await expect(page.locator("details[open]")).toHaveCount(0);
    for (const part of ["how", "results"]) {
      const section = page.locator(`#${part}`);
      await expect(section.locator(".deep > .told")).toBeHidden();
      // The part is told without it.
      await expect(section.locator(".section__body > .told > p").first()).toBeVisible();
    }
    await unfold(page);
    const diagrams = page.getByRole("img").and(page.locator("#how svg.diagram"));
    expect(await diagrams.count()).toBeGreaterThan(0);
    await expect(page.locator("svg.diagram")).toHaveCount(await diagrams.count());
    for (const diagram of await diagrams.all()) await expect(diagram).toHaveAccessibleName(/.+/);
  });

  test(`${path}: the film is loaded when it is played and not before, is in the page's language, and can be jumped through`, async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith(".webm")) requested.push(new URL(request.url()).pathname);
    });
    await page.goto(path);
    await hydrated(page);
    const name = words.study.film(project.title);
    const link = page.getByRole("link", { name: `${name} ${words.study.play}` });
    await link.scrollIntoViewIfNeeded();
    const poster = link.locator("img");
    await expect.poll(() => poster.evaluate((still: HTMLImageElement) => still.complete && still.naturalWidth)).toBe(1920);
    await page.waitForLoadState("networkidle");
    expect(requested, "the film was fetched before anyone played it").toEqual([]);

    const box = (await poster.boundingBox())!;
    await link.click();
    const video = page.locator("video");
    await expect(video).toBeFocused();
    await expect(video).toHaveAccessibleName(name);
    await expect(video).toHaveJSProperty("controls", true);
    await expect(video).toHaveJSProperty("muted", true);
    expect((await video.boundingBox())!.height, "the player moves the page").toBeCloseTo(box.height, 0);
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), "it plays at once").toBeGreaterThan(0);
    // Vite puts a fingerprint of eight signs behind the name.
    for (const file of requested) expect(file).toMatch(new RegExp(`^/assets/${project.slug}${locale === "it" ? "\\.it" : ""}-[\\w-]{8}\\.webm$`));

    // Straight away, while the file is still arriving: the hardest moment.
    const { size, duration } = await video.evaluate((element: HTMLVideoElement) => {
      element.currentTime = 20;
      return { size: [element.videoWidth, element.videoHeight], duration: element.duration };
    });
    expect(size).toEqual([1920, 1080]);
    expect(duration).toBeGreaterThan(20);
    expect(duration).toBeLessThan(45);
    const playingFrom20 = () => video.evaluate((element: HTMLVideoElement) => !element.error && !element.seeking && element.currentTime > 20);
    await expect.poll(playingFrom20, { message: "it jumps ahead and plays on", timeout: 10_000 }).toBe(true);
  });

  test(`${path} tells in words each step the film shows`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("#demo .use > li")).toHaveCount(films[project.slug]![locale].steps.length);
    await expect(page.locator("#demo figcaption")).toHaveText(/\S/);
  });
}

test("a fold opens and closes with the keyboard", async ({ page }) => {
  for (const { root, content } of LANGUAGES) {
    await page.goto(`${root}work/llm-as-judge/`);
    for (const part of ["how", "results"]) {
      const fold = page.locator(`#${part} details.deep`);
      const summary = fold.locator("summary");
      await expect(summary).toContainText(content.words.study.fold);
      await summary.focus();
      await page.keyboard.press("Enter");
      await expect(fold.locator("> .told")).toBeVisible();
      await expect(summary).toBeFocused();
      await page.keyboard.press("Space");
      await expect(fold.locator("> .told")).toBeHidden();
    }
  }
});

test("without JavaScript a film's poster links to the film in the page's language", async ({ browser, request }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  for (const { path, project, content } of STUDIES) {
    await page.goto(path);
    const href = await film(page).getAttribute("href");
    expect(href).toMatch(new RegExp(`^/assets/${project.slug}${content.locale === "it" ? "\\.it" : ""}-[\\w-]{8}\\.webm$`));
    const range = await request.get(href!, { headers: { Range: "bytes=0-99" } });
    expect([range.status(), range.headers()["content-type"]], path).toEqual([206, "video/webm"]);
  }
  await context.close();
});

// The projects' READMEs link to it.
test("the address of a case study with #demo opens at its film", async ({ page }) => {
  for (const { path } of STUDIES) {
    await page.goto(`${path}#demo`);
    await hydrated(page);
    await expect(page.locator("#demo h2"), path).toBeInViewport();
    await expect(film(page), path).toBeInViewport();
    await expect.poll(() => new URL(page.url()).hash).toBe("");
  }
});

test("the projects stand in a row that can be gone along both ways, and ends at the first and the last", async ({ page }) => {
  for (const { root, content } of LANGUAGES) {
    const { before, next } = content.words.ways;
    const way = async (rel: "prev" | "next", name: string, to: number) => {
      const link = page.locator(`.dock a[rel=${rel}]`);
      await expect(link).toHaveAccessibleName(`${name}: ${content.projects[to]!.title}`);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${root}work/${projects[to]!.slug}/$`));
      // The slide goes by the same row (public/before.js).
      const besides = () => page.locator("link[rel=prev], link[rel=next]").evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      await expect.poll(besides).toEqual([to - 1, to + 1].filter((i) => projects[i]).map((i) => `${root}work/${projects[i]!.slug}/`));
    };
    const last = projects.length - 1;
    await page.goto(`${root}work/${projects[0]!.slug}/`);
    await expect(page.locator(".dock a[rel=prev]")).toHaveCount(0);
    for (let i = 1; i <= last; i++) await way("next", next, i);
    await expect(page.locator(".dock a[rel=next]")).toHaveCount(0);
    for (let i = last - 1; i >= 0; i--) await way("prev", before, i);
  }
});

test("Previous and Next stand side by side, as wide as each other", async ({ page }) => {
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const { root } of LANGUAGES) {
      await page.goto(`${root}work/llm-as-judge/`);
      const pair = () =>
        page.locator(".dock__bar a[rel]").evaluateAll((links) => {
          const [one, other] = links.map((link) => link.getBoundingClientRect());
          return [Math.abs(one!.right - other!.left), Math.abs(one!.width - other!.width)].map((off) => off < 1);
        });
      await expect.poll(pair, `${root} at ${width}`).toEqual([true, true]);
    }
  }
});

test("on a laptop the first window holds the facts alone, and every diagram fits its fold", async ({ page }) => {
  for (const [width, height] of [
    [1024, 768],
    [1280, 720],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const { path } of STUDIES.filter(({ project }) => ["remindrai", "self-correcting-rag"].includes(project.slug))) {
      await page.goto(path);
      const dock = (await page.locator(".dock__bar").boundingBox())!;
      const facts = (await page.locator(".case__header").boundingBox())!;
      // The room kept for the dock is a little higher than the dock.
      expect(facts.y + facts.height, `${path} at ${width}: the scene under the facts looks in over the dock`).toBeGreaterThan(dock.y - 16);
      await unfold(page);
      const over = await page.locator(".diagram__scroll").evaluateAll((frames) => frames.map((frame) => frame.scrollWidth - frame.clientWidth));
      expect(Math.max(...over), `${path} at ${width}: a diagram is cut`).toBe(0);
    }
  }
});

test("on a phone a wide table's caption stays in its frame, and a diagram's labels stay legible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/remindrai/");
  await unfold(page);
  const widest = page.locator(".table-scroll").nth(
    await page.locator(".table-scroll").evaluateAll((frames) => {
      const over = frames.map((frame) => frame.scrollWidth - frame.clientWidth);
      return over.indexOf(Math.max(...over));
    })
  );
  const overhang = () =>
    widest.evaluate((element) => {
      const caption = element.querySelector("caption")!.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return Math.max(box.left - caption.left, caption.right - box.right);
    });
  expect(await widest.evaluate((element) => element.scrollWidth - element.clientWidth), "the table is wider than a phone").toBeGreaterThan(50);
  expect(await overhang()).toBeLessThanOrEqual(1);
  await widest.evaluate((element) => element.scrollTo({ left: element.scrollWidth, behavior: "instant" }));
  expect(await overhang()).toBeLessThanOrEqual(1);

  // The widest drawing on the site is on this page, so the one scaled down the most.
  const smallest = await page.locator("svg.diagram").evaluateAll((diagrams) =>
    Math.min(
      ...(diagrams as SVGSVGElement[]).flatMap((svg) => {
        const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        return [...svg.querySelectorAll("text")].map((text) => parseFloat(getComputedStyle(text).fontSize) * scale);
      })
    )
  );
  expect(smallest).toBeGreaterThanOrEqual(9.5);
});

for (const { path } of STUDIES) {
  test(`${path} unfolded on a phone: what scrolls sideways is a named tab stop, and axe passes`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await hydrated(page);
    await unfold(page);
    let scrolling = 0;
    for (const scroller of await page.locator(".table-scroll, .diagram__scroll").all()) {
      if (!(await scroller.evaluate((element) => element.scrollWidth > element.clientWidth))) continue;
      scrolling += 1;
      await expect(scroller).toHaveAttribute("tabindex", "0");
      await expect(scroller).toHaveRole("region");
      // Read from the attributes: in Firefox, axe after toHaveAccessibleName
      // crashes the page (Playwright 1.65).
      const name = await scroller.evaluate(
        (element) => element.getAttribute("aria-label") ?? document.getElementById(element.getAttribute("aria-labelledby") ?? "")?.textContent ?? ""
      );
      expect(name.trim()).not.toBe("");
    }
    expect(scrolling, "a diagram is wider than a phone").toBeGreaterThan(0);
    expect(violations(await axe(page).analyze())).toEqual([]);
  });
}
