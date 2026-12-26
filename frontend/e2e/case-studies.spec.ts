// The case studies: contents, diagrams, tables and demo videos.
import { projects } from "../src/content/projects.ts";
import { axe, contextWith, expect, hydrated, test, violations } from "./support.ts";

for (const project of projects) {
  test(`${project.title}: contents, diagram and links all resolve`, async ({ page }) => {
    await page.goto(`/work/${project.slug}/`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(project.title);
    const diagrams = page.getByRole("img").and(page.locator("svg.diagram"));
    expect(await diagrams.count()).toBeGreaterThan(0);
    for (const diagram of await diagrams.all()) await expect(diagram).toHaveAccessibleName(/.+/);
    const targets = await page.locator(".case__toc a").evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
    expect(targets.length).toBeGreaterThan(3);
    for (const target of targets) await expect(page.locator(target)).toHaveCount(1);
    const ld = await page.locator('script[type="application/ld+json"]').textContent();
    expect(JSON.parse(ld!)["@graph"][0]["@type"]).toBe("TechArticle");
  });
}

for (const slug of ["self-correcting-rag", "llm-as-judge", "ai-workflow-assistant"]) {
  test(`${slug}: the demo video loads when it is played, not before, and can be jumped through`, async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith(".webm")) requested.push(request.url());
    });
    await page.goto(`/work/${slug}/`);
    const play = page.getByRole("link", { name: /^Recording of .+ Play the recording$/ });
    await play.scrollIntoViewIfNeeded();
    await expect(play.locator("img")).toHaveJSProperty("complete", true);
    await page.waitForLoadState("networkidle");
    expect(requested, "the video was fetched before anyone played it").toEqual([]);

    const poster = await play.locator("img").boundingBox();
    await play.click();
    const video = page.locator("video");
    await expect(video).toBeFocused();
    await expect(video).toHaveAccessibleName(/^Recording of /);
    await expect(video).toHaveJSProperty("controls", true);
    expect((await video.boundingBox())!.height, "the player moves the page").toBeCloseTo(poster!.height, 0);
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), "it plays at once").toBeGreaterThan(0);

    // Straight away, while the file is still arriving: the hardest moment.
    const { size, duration } = await video.evaluate((element: HTMLVideoElement) => {
      element.currentTime = 30;
      return { size: [element.videoWidth, element.videoHeight], duration: element.duration };
    });
    expect(size).toEqual([1920, 1080]);
    expect(duration).toBeLessThan(60);
    const playingFrom30 = () => video.evaluate((element: HTMLVideoElement) => !element.error && !element.seeking && element.currentTime > 30);
    await expect.poll(playingFrom30, { message: "it jumps ahead and plays on", timeout: 10_000 }).toBe(true);
  });
}

test("without JavaScript a demo's poster links to its recording", async ({ browser, request }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/work/llm-as-judge/");
  const href = await page.getByRole("link", { name: /Play the recording$/ }).getAttribute("href");
  const range = await request.get(href!, { headers: { Range: "bytes=0-99" } });
  expect([range.status(), range.headers()["content-type"]]).toEqual([206, "video/webm"]);
  await context.close();
});

test("on a phone the contents fold above the article, and choosing a section goes there", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/remindrai/");
  await hydrated(page);
  await expect(page.locator(".case__toc")).toBeHidden();
  const contents = page.locator(".case__jump details");
  await contents.locator("summary").click();
  const last = contents.getByRole("link").last();
  await expect(contents.getByRole("link")).toHaveCount(await page.locator(".case__section").count());
  const target = (await last.getAttribute("href"))!;
  await last.click();
  await expect(contents).not.toHaveAttribute("open");
  await expect(page.locator(target)).toBeInViewport();
  await expect(page.locator(target)).toBeFocused();
  expect(new URL(page.url()).hash).toBe("");
});

test("previous and next lead round every case study", async ({ page }) => {
  const paths = projects.map((project) => `/work/${project.slug}/`);
  await page.goto(paths[0]!);
  for (let index = 0; index < paths.length; index += 1) {
    const links = page.getByRole("navigation", { name: "Other case studies" }).getByRole("link");
    const next = paths[(index + 1) % paths.length]!;
    await expect(links).toHaveCount(2);
    await expect(links.first()).toHaveAttribute("href", paths[(index + paths.length - 1) % paths.length]!);
    await expect(links.last()).toHaveAttribute("href", next);
    await links.last().click();
    await expect(page).toHaveURL(new RegExp(`${next}$`));
  }
});

test("on a phone a wide table's caption stays in its frame, and a diagram's labels stay legible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/fastapi-niche-assistant/");
  const frame = page.locator(".table-scroll").first();
  const overhang = () =>
    frame.evaluate((element) => {
      const caption = element.querySelector("caption")!.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return Math.max(box.left - caption.left, caption.right - box.right);
    });
  expect(await frame.evaluate((element) => element.scrollWidth - element.clientWidth), "the table is wider than a phone").toBeGreaterThan(100);
  expect(await overhang()).toBeLessThanOrEqual(1);
  await frame.evaluate((element) => element.scrollTo({ left: element.scrollWidth, behavior: "instant" }));
  expect(await overhang()).toBeLessThanOrEqual(1);

  // The widest drawing on the site, so the one scaled down the most.
  await page.goto("/work/remindrai/");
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

for (const project of projects) {
  test(`${project.title} on a phone: what scrolls sideways is a named tab stop, and axe passes`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/work/${project.slug}/`);
    await hydrated(page);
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
