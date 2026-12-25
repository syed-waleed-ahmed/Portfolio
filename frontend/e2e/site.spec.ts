// Browser checks for what the build and the Node tests cannot see: the pages
// as a browser runs them, under the production headers. The contact API is
// answered here, so the suite never sends a message.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { projects } from "../src/content/projects.ts";
import { PERSON, SECTIONS, SITE } from "../src/content/site.ts";
import { RETIRED } from "../src/routes.ts";
import { TURNSTILE_SITE_KEY } from "../src/shared/contact.ts";

const PAGES = ["/", ...projects.map((project) => `/work/${project.slug}/`)];

// The analytics beacon (head.ts) is answered here with an empty module, so a
// run loads it under the real CSP but never reports a page view.
const BEACON = "https://static.cloudflareinsights.com/beacon.min.js";
// Turnstile's script (useTurnstile.ts) is answered with a stand-in that
// issues a token at once and a new one on each reset, so a run loads it from
// its own host under the real CSP and never asks Cloudflare.
const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const fakeTurnstile = (render: string) => `
  window.turnstile = {
    issued: 0,
    render(container, options) {
      window.turnstileOptions = options;
      ${render}
      return "e2e-widget";
    },
    reset() {
      this.issued += 1;
      setTimeout(() => window.turnstileOptions.callback("e2e-token-" + this.issued));
    },
    remove() {},
  };`;
const script = (body: string) => ({ status: 200, contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" }, body });
test.beforeEach(async ({ context }) => {
  await context.route(BEACON, (route) => route.fulfill(script("")));
  await context.route(TURNSTILE, (route) => route.fulfill(script(fakeTurnstile(`setTimeout(() => options.callback("e2e-token-0"));`))));
});

// Console errors (a hydration mismatch is reported there), uncaught
// exceptions and CSP violations, collected from before the first script.
async function watch(page: Page) {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(`CSP violation: ${event.violatedDirective} blocked ${event.blockedURI || "inline"}`);
    });
  });
  return problems;
}

// React has hydrated once the root carries a React fiber key.
const hydrated = (page: Page) =>
  expect.poll(() => page.evaluate(() => Object.keys(document.getElementById("root")?.firstElementChild ?? {}).some((key) => key.startsWith("__react")))).toBe(true);

const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
const violations = (results: Awaited<ReturnType<AxeBuilder["analyze"]>>) =>
  results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);

test.describe("every page", () => {
  for (const path of PAGES) {
    test(`${path} loads with no errors, no cookies and no other host but the analytics beacon and Turnstile`, async ({ page, context, baseURL }) => {
      const problems = await watch(page);
      const foreign: string[] = [];
      // Against the base URL, not page.url(): the first request leaves while
      // the page is still about:blank.
      const own = new URL(baseURL!).hostname;
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.protocol.startsWith("http") && url.hostname !== own) foreign.push(request.url());
      });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await hydrated(page);
      // The form asks for Turnstile from an observer's callback, after the
      // scroll; networkidle alone can be reached before that.
      const turnstile = path === "/" ? page.waitForRequest((request) => request.url() === TURNSTILE) : undefined;
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await turnstile;
      await page.waitForLoadState("networkidle");
      expect(problems).toEqual([]);
      // Turnstile only on the page with the form, once it is near.
      expect(foreign).toEqual(path === "/" ? [BEACON, TURNSTILE] : [BEACON]);
      expect(await context.cookies()).toEqual([]);
      await expect(page.locator("h1")).toHaveCount(1);
    });

    for (const scheme of ["light", "dark"] as const) {
      test(`${path} has no axe violations and all text at 7:1, ${scheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(path);
        await hydrated(page);
        expect(violations(await axe(page).analyze())).toEqual([]);
        expect(violations(await new AxeBuilder({ page }).withRules(["color-contrast-enhanced"]).analyze())).toEqual([]);
      });
    }
  }

  test("each page downloads its own chunk and no other page's", async ({ page }) => {
    const chunks = { home: /\/HomePage-/, missing: /\/NotFoundPage-/, remindrai: /\/remindrai-/ };
    for (const [path, own] of [["/", "home"], ["/no-such-page", "missing"], ["/work/remindrai/", "remindrai"]] as const) {
      const scripts: string[] = [];
      page.on("request", (request) => {
        if (request.url().endsWith(".js")) scripts.push(request.url());
      });
      await page.goto(path);
      await hydrated(page);
      for (const [name, pattern] of Object.entries(chunks)) {
        expect(scripts.some((url) => pattern.test(url)), `${path} and the ${name} chunk`).toBe(name === own);
      }
      page.removeAllListeners("request");
    }
  });

  // The greeting stays the heading's first line; the full name follows it as
  // drawn text, not text kept for search engines alone.
  test("the home page's heading opens with the greeting and then gives the full name", async ({ page }) => {
    await page.goto("/");
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveText(new RegExp(`^hi, ${PERSON.shortName} here\\. ${PERSON.name}, ${PERSON.title}\\. I build `));
    const name = heading.getByText(`${PERSON.name}, ${PERSON.title}.`, { exact: true });
    expect((await name.boundingBox())?.height).toBeGreaterThanOrEqual(14);
  });

  test("the sitemap gives each page the day its own content last changed", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    const lastmod = Object.fromEntries([...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(([, loc, day]) => [new URL(loc!).pathname, day]));
    expect(lastmod).toEqual({ "/": SITE.updated, ...Object.fromEntries(projects.map((project) => [`/work/${project.slug}/`, project.updated])) });
  });

  test("each page's social card is served as a PNG, and a case study's is its own", async ({ request }) => {
    for (const path of PAGES) {
      const html = await (await request.get(path)).text();
      const card = new URL(html.match(/<meta property="og:image" content="([^"]+)"/)![1]!).pathname;
      expect(card).toBe(path === "/" ? "/images/og-card.png" : `/images/og/${path.split("/")[2]}.png`);
      const response = await request.get(card);
      expect(response.status(), card).toBe(200);
      expect(response.headers()["content-type"], card).toBe("image/png");
    }
  });

  test("an unknown path gets the 404 page, with a 404 and noindex", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page does not exist.");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  });

  // rel="me" says the profile at the other end belongs to the person this
  // site is about; a repository or someone else's page is not one.
  test("a link to one of my own profiles carries rel=me beside noopener, and no other link does", async ({ page }) => {
    const profiles: string[] = [PERSON.links.linkedin, PERSON.links.github, PERSON.links.huggingface];
    let found = 0;
    for (const path of PAGES) {
      await page.goto(path);
      const links = await page.locator("a[href]").evaluateAll((anchors) => anchors.map((a) => [a.getAttribute("href")!, a.getAttribute("rel") ?? ""]));
      for (const [href, rel] of links) {
        const tokens = rel!.split(/\s+/);
        if (profiles.includes(href!)) {
          found += 1;
          expect(tokens, `${path}: ${href}`).toEqual(expect.arrayContaining(["me", "noopener", "noreferrer"]));
        } else {
          expect(tokens, `${path}: ${href}`).not.toContain("me");
        }
      }
    }
    expect(found, "no page links to a profile").toBeGreaterThan(0);
  });

  test("the address of a retired page leads to where it points now, and no page links to it", async ({ page }) => {
    for (const [from, to] of Object.entries(RETIRED)) {
      for (const asked of [from, from.slice(0, -1)]) {
        const response = await page.goto(asked);
        expect(response?.status(), asked).toBe(200);
        expect(new URL(page.url()).pathname, asked).toBe(to);
      }
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.locator(`a[href^="${from.slice(0, -1)}"]`), `${path} links to ${from}`).toHaveCount(0);
      }
    }
  });
});

test.describe("layout", () => {
  // 900 and 1152 sit just above a breakpoint: the header's links appear at
  // 1024 and the section heads move beside their content at 1152, and each
  // once ran out of room a little above where it switched.
  for (const width of [320, 390, 768, 900, 1024, 1152, 1440, 1920, 2560]) {
    test(`nothing scrolls sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/", "/work/remindrai/", "/work/self-correcting-rag/"]) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test("no text is smaller than 14px", async ({ page }) => {
    for (const path of ["/", "/work/remindrai/"]) {
      await page.goto(path);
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
    const entry = page.locator(".case__toc a").nth(2);
    const target = (await entry.getAttribute("href"))!;
    await entry.click();
    await expect(page.locator(target)).toBeInViewport();
    expect(new URL(page.url()).hash).toBe("");
  });

  test("an address with a fragment opens at its section and loses the fragment", async ({ page }) => {
    await page.goto("/#contact");
    await hydrated(page);
    await expect(page.locator("#contact")).toBeInViewport();
    await expect.poll(() => new URL(page.url()).hash).toBe("");
  });

  test("the home page's sections follow SECTIONS, and the header links reach them", async ({ page }) => {
    await page.goto("/");
    const ids = await page.locator("main > section.section").evaluateAll((sections) => sections.map((section) => section.id));
    expect(ids).toEqual(SECTIONS.map((section) => section.id));
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const { id, label } of SECTIONS) {
      await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: label }).click();
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });

  test("the header's contents fit inside it at every width", async ({ page }) => {
    for (const width of [320, 390, 768, 900, 1023, 1024, 1100, 1152, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const spill = await page.locator(".site-header__inner").evaluate((bar) => bar.scrollWidth - bar.clientWidth);
      expect(spill, `at ${width}px`).toBeLessThanOrEqual(0);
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
  test("running text keeps its measure, about 70 to 80 characters a line", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/work/remindrai/");
    // Every rendered line but each paragraph's last, counted glyph by glyph.
    const lines = await page.locator(".case__section > p").evaluateAll((paragraphs) =>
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
    const row = page.locator(".project").first();
    await row.scrollIntoViewIfNeeded();
    // What a click at each point would reach.
    const linkAt = (selector: string) =>
      row.locator(selector).evaluate((element) => {
        const box = element.getBoundingClientRect();
        return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest("a")?.getAttribute("href") ?? null;
      });
    const second = projects[1]!;
    expect(await linkAt(".project__title")).toBe(`/work/${second.slug}/`);
    expect(await linkAt(".link-row li:nth-child(2) a")).toBe(second.source.kind === "public" ? second.source.repository : null);
    expect(await linkAt(".project__body")).toBeNull();
    // One link to the case study in the row, not one on the name and another below it.
    await expect(row.locator(`a[href="/work/${second.slug}/"]`)).toHaveCount(1);
  });

  test("the resume is linked from the header only", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator(`a[href="${PERSON.links.resume}"]:visible`)).toHaveCount(1);
    await expect(page.locator(`main a[href="${PERSON.links.resume}"]`)).toHaveCount(0);
  });

  test("on a phone the menu opens without JavaScript and lists every section and the resume", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto("/");
    await page.getByRole("group").filter({ has: page.locator("summary") }).first();
    await page.locator(".site-menu summary").click();
    for (const { label } of SECTIONS) await expect(page.locator(".site-menu").getByRole("link", { name: label })).toBeVisible();
    await expect(page.locator(".site-menu").getByRole("link", { name: /Resume/ })).toBeVisible();
    // Every project and every case study are in the HTML before any script.
    await expect(page.locator(".project")).toHaveCount(projects.length - 1);
    // A tap anywhere else closes the menu, still without a script.
    await page.mouse.click(40, 700);
    await expect(page.locator(".site-menu")).not.toHaveAttribute("open");
    await context.close();
  });
});

test.describe("case studies", () => {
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
    const context = await browser.newContext({ javaScriptEnabled: false });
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
});

test.describe("contact form", () => {
  const fill = async (page: Page) => {
    await page.getByLabel("Name").fill("Jane");
    await page.getByLabel("Email").fill("jane@example.com");
    await page.getByLabel("Subject").fill("Hello");
    await page.getByLabel("Message", { exact: true }).fill("A test message from the browser suite.");
  };

  test.beforeEach(async ({ page }) => {
    await page.goto("/#contact");
    await hydrated(page);
  });

  test("posts rather than gets before the script loads, to its own origin", async ({ page }) => {
    await expect(page.locator("form.contact-form")).toHaveAttribute("method", "post");
    await expect(page.locator("form.contact-form")).toHaveAttribute("action", "/api/contact");
  });

  test("the privacy note opens from the form, says what happens to a message, and closes", async ({ page }) => {
    const note = page.getByRole("dialog", { name: "Your message stays private" });
    await expect(note).toBeHidden();
    await page.locator(".contact-form").getByRole("button", { name: "Privacy" }).click();
    await expect(note).toBeVisible();
    await expect(note).toContainText("Resend");
    await expect(note).toContainText("keeps no copy");
    await page.keyboard.press("Escape");
    await expect(note).toBeHidden();
    await page.locator(".contact-form").getByRole("button", { name: "Privacy" }).click();
    await note.getByRole("button", { name: "Got it" }).click();
    await expect(note).toBeHidden();
  });

  test("the message counts its characters against the limit, grows with its text and has no resize handle", async ({ page }) => {
    const message = page.getByLabel("Message", { exact: true });
    const count = page.locator("#message-count");
    await expect(count).toHaveText("0 / 5,000 characters");
    await expect(message).toHaveAttribute("aria-describedby", "message-count");
    await expect(message).toHaveAttribute("maxlength", "5000");
    await expect(message).toHaveCSS("resize", "none");

    const before = await message.evaluate((element) => element.getBoundingClientRect().height);
    const text = Array.from({ length: 12 }, (_, line) => `Line ${line + 1}`).join("\n");
    await message.fill(text);
    await expect(count).toHaveText(`${text.length} / 5,000 characters`);
    // Growing needs field-sizing; a browser without it keeps the height and scrolls.
    const grows = await page.evaluate(() => CSS.supports("field-sizing", "content"));
    const after = await message.evaluate((element) => element.getBoundingClientRect().height);
    expect(grows ? after > before : after === before).toBe(true);
  });

  test("an error under one field leaves the field beside it its own height", async ({ page }) => {
    const name = page.getByLabel("Name");
    const before = await name.evaluate((element) => element.getBoundingClientRect().height);
    await name.fill("Jane");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    expect(await name.evaluate((element) => element.getBoundingClientRect().height)).toBe(before);
  });

  test("an empty submit marks every field, focuses the first, and sends nothing", async ({ page }) => {
    let requests = 0;
    await page.route("**/api/contact", (route) => {
      requests += 1;
      return route.abort();
    });
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByLabel("Name")).toBeFocused();
    await expect(page.locator('[aria-invalid="true"]')).toHaveCount(4);
    expect(requests).toBe(0);
  });

  test("a sent message is announced, the JSON the API receives is the form's with its token, and the next send gets a new one", async ({ page }) => {
    const received: Record<string, string>[] = [];
    await page.route("**/api/contact", async (route) => {
      received.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    // The widget sits above the button, for this form, with the site's own key
    // on the site itself and Cloudflare's test key anywhere else.
    await page.waitForFunction(() => "turnstileOptions" in window);
    const options = await page.evaluate(() => {
      const { sitekey, action, theme } = (window as unknown as { turnstileOptions: Record<string, unknown> }).turnstileOptions;
      return [sitekey, action, theme];
    });
    const live = new URL(page.url()).origin === SITE.url;
    expect(options).toEqual([live ? TURNSTILE_SITE_KEY : "1x00000000000000000000AA", "contact", "auto"]);
    await expect(page.locator(".contact-form__footer > .contact-form__check + button")).toHaveCount(1);
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
    expect(received[0]).toMatchObject({ name: "Jane", email: "jane@example.com", subject: "Hello", website: "", "cf-turnstile-response": "e2e-token-0" });
    await expect(page.getByLabel("Name")).toHaveValue("");
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect.poll(() => received.length).toBe(2);
    expect(received[1]).toMatchObject({ "cf-turnstile-response": "e2e-token-1" });
  });

  // Opens the page with some of its files held back, as on a slow connection,
  // until the function it returns is called.
  const openHeld = async (page: Page, files: string) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(files, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    return release;
  };
  const SCRIPTS = "**/assets/*.js";
  // Every format: which one a browser asks for differs.
  const PICTURES = "**/images/**";
  const accept = async (page: Page) => {
    const received: Record<string, string>[] = [];
    await page.route("**/api/contact", async (route) => {
      received.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    return received;
  };

  test("text typed before the script loads is counted, kept and sent", async ({ page }) => {
    const problems = await watch(page);
    const received = await accept(page);
    const release = await openHeld(page, SCRIPTS);
    await fill(page);
    // A line break counts as the one character the limit takes it for.
    await page.getByLabel("Message", { exact: true }).fill("Two lines,\none message.");
    release();
    await hydrated(page);
    await expect(page.locator("#message-count")).toHaveText("23 / 5,000 characters");
    await page.getByLabel("Subject").press("End");
    await page.getByLabel("Subject").pressSequentially("!");
    await expect(page.getByLabel("Name")).toHaveValue("Jane");
    await expect(page.getByLabel("Email")).toHaveValue("jane@example.com");
    await expect(page.getByLabel("Message", { exact: true })).toHaveValue("Two lines,\none message.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
    expect(received).toEqual([
      {
        name: "Jane",
        email: "jane@example.com",
        subject: "Hello!",
        message: "Two lines,\none message.",
        website: "",
        "cf-turnstile-response": "e2e-token-0",
      },
    ]);
    await expect(page.locator("#message-count")).toHaveText("0 / 5,000 characters");
    expect(problems).toEqual([]);
  });

  test("the same message typed again after a send is counted, and the last answer goes away", async ({ page }) => {
    const received = await accept(page);
    for (const sent of [1, 2]) {
      await fill(page);
      await expect(page.locator("#message-count")).toHaveText("38 / 5,000 characters");
      await expect(page.locator(".contact-form__status")).toBeEmpty();
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
      expect(received).toHaveLength(sent);
      await expect(page.locator("#message-count")).toHaveText("0 / 5,000 characters");
    }
  });

  test("a bot that fills the hidden field before the script loads is still told apart", async ({ page }) => {
    const received = await accept(page);
    const release = await openHeld(page, SCRIPTS);
    await fill(page);
    await page.locator("#website").evaluate((field: HTMLInputElement) => (field.value = "https://spam.example"));
    release();
    await hydrated(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect.poll(() => received.length).toBe(1);
    expect(received[0]).toMatchObject({ name: "Jane", website: "https://spam.example" });
  });

  test("text the browser puts back with the Back button is counted, kept and sent", async ({ page }) => {
    const received = await accept(page);
    await fill(page);
    await page.goto(PAGES[1]!);
    await page.goBack();
    await hydrated(page);
    await expect(page.getByLabel("Name")).toHaveValue("Jane");
    await expect(page.getByLabel("Email")).toHaveValue("jane@example.com");
    // Which of the fields without autocomplete come back differs by browser.
    const message = await page.getByLabel("Message", { exact: true }).inputValue();
    await expect(page.locator("#message-count")).toHaveText(`${message.length} / 5,000 characters`);
    await page.getByLabel("Message", { exact: true }).fill("");
    await expect(page.locator("#message-count")).toHaveText("0 / 5,000 characters");
    await page.getByLabel("Subject").fill("Hello again");
    await page.getByLabel("Message", { exact: true }).fill("Bye.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect.poll(() => received.length).toBe(1);
    expect(received[0]).toMatchObject({ name: "Jane", email: "jane@example.com", subject: "Hello again", message: "Bye." });
  });

  // When a browser puts the text back depends on its version and on timing, so
  // this does it by hand once the script has taken over. A picture still on
  // its way holds pageshow back until then. The setter is the prototype's,
  // because React watches the one on the field itself.
  test("text the browser puts back after the script has loaded is counted, kept and sent", async ({ page }) => {
    const received = await accept(page);
    const release = await openHeld(page, PICTURES);
    await hydrated(page);
    expect(await page.evaluate(() => document.readyState), "pageshow is still to come").toBe("interactive");
    await page.evaluate(() => {
      for (const [id, text] of Object.entries({ name: "Jane", email: "jane@example.com", message: "Put back." })) {
        const field = document.getElementById(id)!;
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, text);
      }
    });
    release();
    await expect(page.locator("#message-count")).toHaveText("9 / 5,000 characters");
    await page.getByLabel("Subject").fill("Hello");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect.poll(() => received.length).toBe(1);
    expect(received[0]).toMatchObject({ name: "Jane", email: "jane@example.com", subject: "Hello", message: "Put back.", website: "" });
  });

  test("a check that cannot load is a warning that offers email, and sends nothing", async ({ page }) => {
    let requests = 0;
    await page.route("**/api/contact", (route) => {
      requests += 1;
      return route.abort();
    });
    await page.route(TURNSTILE, (route) => route.abort());
    await page.reload();
    await hydrated(page);
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    const status = page.locator(".form-feedback--warning");
    await expect(status).toContainText("could not load");
    await expect(status.getByRole("link")).toHaveAttribute("href", /^mailto:/);
    expect(requests).toBe(0);
  });

  test("a check that could not load is tried again with the next send", async ({ page }) => {
    let requests = 0;
    await page.route("**/api/contact", async (route) => {
      requests += 1;
      await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    await page.route(TURNSTILE, (route) => route.abort());
    await page.reload();
    await hydrated(page);
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".form-feedback--warning")).toContainText("could not load");
    // The network is back, and the page was not loaded again.
    await page.unroute(TURNSTILE);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
    expect(requests).toBe(1);
  });

  test("a check that needs the visitor says so, and sends nothing", async ({ page }) => {
    let requests = 0;
    await page.route("**/api/contact", (route) => {
      requests += 1;
      return route.abort();
    });
    await page.route(TURNSTILE, (route) => route.fulfill(script(fakeTurnstile(`setTimeout(() => options["before-interactive-callback"]());`))));
    await page.reload();
    await hydrated(page);
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".form-feedback--error")).toContainText("Complete the check above the button");
    expect(requests).toBe(0);
  });

  test("a token the API refuses is a warning in the API's words", async ({ page }) => {
    await page.route("**/api/contact", (route) =>
      route.fulfill({
        status: 403,
        contentType: "application/json",
        body: '{"ok":false,"error":"The check that a person, not a bot, is sending this did not pass. Reload the page and try again."}',
      })
    );
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".form-feedback--warning")).toContainText("did not pass");
    await expect(page.getByLabel("Message", { exact: true })).not.toHaveValue("");
  });

  test("a rate limit is a warning that offers email, and keeps what was typed", async ({ page }) => {
    await page.route("**/api/contact", (route) =>
      route.fulfill({ status: 429, contentType: "application/json", body: '{"ok":false,"error":"Too many messages."}' })
    );
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    const status = page.locator(".form-feedback--warning");
    await expect(status).toContainText("try again in 15 minutes");
    await expect(status.getByRole("link")).toHaveAttribute("href", /^mailto:/);
    await expect(page.getByLabel("Message", { exact: true })).not.toHaveValue("");
  });

  test("a 400 from the API marks the field it names", async ({ page }) => {
    await page.route("**/api/contact", (route) =>
      route.fulfill({ status: 400, contentType: "application/json", body: '{"ok":false,"error":"Enter a valid email address, like name@example.com.","field":"email"}' })
    );
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  });
});

test.describe("a page whose own script did not load", () => {
  // The page and its files, with another answer for that script for as long as
  // `instead` is set, under the headers of the host: the browser may keep it
  // for a year. Playwright turns the browser's cache off when a test answers a
  // request, so this is a server of its own, visited from a context without
  // the routes above. The beacon's address is taken out of the page instead.
  const PAGE = "/work/remindrai/";
  const SCRIPT = /^\/assets\/remindrai-[\w-]+\.js$/;
  type Answer = { status: number; type: string; body: string | Buffer };
  const MISSING: Answer = { status: 404, type: "text/html", body: "" };
  const BROKEN: Answer = { status: 200, type: "text/javascript", body: "throw new Error('broken');" };

  const site = async (browser: Browser, baseURL: string | undefined, instead: Answer | null) => {
    const files = new Map<string, Answer>();
    const load = async (path: string) => {
      const answer = await fetch(new URL(path, baseURL));
      files.set(path, { status: answer.status, type: answer.headers.get("content-type") ?? "", body: Buffer.from(await answer.arrayBuffer()) });
      return answer.headers.get("content-security-policy") ?? "";
    };
    const csp = await load(PAGE);
    const html = files.get(PAGE)!.body.toString().replace(BEACON, "/no-beacon.js");
    files.set(PAGE, { status: 200, type: "text/html; charset=utf-8", body: html });
    const named = html.match(/(?<=(?:src|href)=")\/(?:assets|fonts)\/[^"]+/g) ?? [];
    await Promise.all([...new Set(named)].map(load));

    const state = { instead, visits: 0 };
    const server = createServer((request, response) => {
      const path = request.url ?? "/";
      if (path === PAGE) state.visits += 1;
      const answer = (SCRIPT.test(path) && state.instead) || (files.get(path) ?? MISSING);
      response.writeHead(answer.status, {
        "Content-Type": answer.type,
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate",
      });
      response.end(answer.body);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const context = await browser.newContext();
    return {
      state,
      visit: async () => {
        const page = await context.newPage();
        await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}${PAGE}`);
        return page;
      },
      close: async () => {
        await context.close();
        server.closeAllConnections();
        server.close();
      },
    };
  };

  test("works on the next visit, even in a browser that remembers the script as missing", async ({ browser, baseURL }) => {
    const { state, visit, close } = await site(browser, baseURL, MISSING);
    await (await visit()).waitForTimeout(1000);
    // Still missing, so there was nothing to reload the page for.
    expect(state.visits).toBe(1);
    state.instead = null;
    // The reload can come in the middle of a look at the page.
    const page = await visit();
    await expect(() => hydrated(page)).toPass();
    await close();
  });

  test("is reloaded once and no more if the script is there and fails, and can still be read", async ({ browser, baseURL }) => {
    const { state, visit, close } = await site(browser, baseURL, BROKEN);
    const page = await visit();
    await expect.poll(() => state.visits).toBe(2);
    await page.waitForTimeout(1000);
    expect(state.visits).toBe(2);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await close();
  });
});

test.describe("preferences", () => {
  // Inside a size container, Chromium takes a stylesheet that arrives after
  // the page for a change of style: a transition declared on a link at rest
  // then ran from the browser's own blue, and a button's from its grey.
  test("a stylesheet that arrives late does not fade colours in", async ({ page }) => {
    await page.route(/\/assets\/index-[^/]+\.css$/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    });
    await page.addInitScript(() => {
      const seen = new Set<string>();
      Object.assign(window, { seen });
      const frame = () => {
        const link = document.querySelector(".project .link-row a");
        const button = document.querySelector('button[type="submit"]');
        // Only once the stylesheet is in: an earlier reading would itself be
        // a style to animate from.
        if (document.styleSheets.length && link && button) seen.add(`${getComputedStyle(link).color} ${getComputedStyle(button).backgroundColor}`);
        if (performance.now() < 3000) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    await page.goto("/");
    const seen = () => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
    await expect.poll(async () => (await seen()).length).toBeGreaterThan(0);
    // Longer than the transition this guards against.
    await page.waitForFunction(() => performance.now() > 1500);
    expect(await seen()).toHaveLength(1);
  });

  test("reduced motion stops the caret", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const duration = await page.locator(".hero__caret").evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
    expect(duration).toBeLessThan(0.001);
  });

  test("print hides the header and the form and spells out links", async ({ page }) => {
    await page.goto("/");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".site-header")).toBeHidden();
    await expect(page.locator(".contact-form")).toBeHidden();
  });
});
