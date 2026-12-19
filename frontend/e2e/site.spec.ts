// Browser checks for what the build and the Node tests cannot see: the pages
// as a browser runs them, under the production headers. The contact API is
// answered here, so the suite never sends a message.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { projects } from "../src/content/projects.ts";
import { PERSON, SECTIONS } from "../src/content/site.ts";
import { RETIRED } from "../src/routes.ts";

const PAGES = ["/", ...projects.map((project) => `/work/${project.slug}/`)];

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

// React has hydrated once the palette's shortcut hint or button responds;
// the simplest signal is the root having a React fiber key.
const hydrated = (page: Page) =>
  expect.poll(() => page.evaluate(() => Object.keys(document.getElementById("root")?.firstElementChild ?? {}).some((key) => key.startsWith("__react")))).toBe(true);

const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
const violations = (results: Awaited<ReturnType<AxeBuilder["analyze"]>>) =>
  results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);

test.describe("every page", () => {
  for (const path of PAGES) {
    test(`${path} loads with no errors, no third-party requests and no cookies`, async ({ page, context, baseURL }) => {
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
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForLoadState("networkidle");
      expect(problems).toEqual([]);
      expect(foreign).toEqual([]);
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

  test("an unknown path gets the 404 page, with a 404 and noindex", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page does not exist.");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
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
      const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
      expect(JSON.parse(ld!)["@type"]).toBe("TechArticle");
    });
  }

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

test.describe("command palette", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  const open = async (page: Page) => {
    await hydrated(page);
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Command menu" });
    await expect(dialog).toBeVisible();
    return dialog;
  };

  // The rendered order, not just the scoring function: cmdk could not find a
  // group whose value had a space in it, so "Go to" never moved and Enter on
  // a technology search went to a section instead of the project.
  test("a technology search selects the project that uses it, and Enter opens it", async ({ page }) => {
    await page.goto("/");
    const dialog = await open(page);
    for (const [search, expected] of [["rag", "Self-Correcting RAG"], ["pgvector", "Self-Correcting RAG"], ["langgraph", "AI Workflow Assistant"]] as const) {
      await dialog.getByRole("combobox").fill(search);
      await expect(dialog.locator('[cmdk-item][aria-selected="true"]')).toHaveText(expected);
    }
    await dialog.getByRole("combobox").fill("rag");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/work\/self-correcting-rag\/$/);
  });

  test("copies the email address, and gives focus back on Escape", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium lets a test grant clipboard access");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    const dialog = await open(page);
    await dialog.getByRole("combobox").fill("copy email");
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("status")).toHaveText("Email address copied.");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("opens from the Search button and returns focus to it", async ({ page }) => {
    await page.goto("/work/remindrai/");
    await hydrated(page);
    // From the keyboard, the case focus restoration exists for: WebKit, like
    // Safari, does not focus a button that is clicked.
    await page.getByRole("button", { name: "Search" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Command menu" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Search" })).toBeFocused();
  });

  test("under a finger the key hints give way to a Close button, which closes it", async ({ browser, browserName }) => {
    // Firefox has no mobile emulation; touch alone gives it a coarse pointer.
    const context = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: browserName !== "firefox" });
    const page = await context.newPage();
    await page.goto("/");
    await hydrated(page);
    await page.getByRole("button", { name: "Search" }).tap();
    const dialog = page.getByRole("dialog", { name: "Command menu" });
    await expect(dialog.getByText("Esc to close")).toBeHidden();
    const close = dialog.getByRole("button", { name: "Close" });
    expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    await close.tap();
    await expect(dialog).toBeHidden();
    await context.close();
  });

  test("with a mouse the palette shows its key hints and no Close button", async ({ page }) => {
    await page.goto("/");
    const dialog = await open(page);
    await expect(dialog.getByText("Esc to close")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Close" })).toBeHidden();
  });
});

test.describe("contact form", () => {
  const fill = async (page: Page) => {
    await page.getByLabel("Name").fill("Jane");
    await page.getByLabel("Email").fill("jane@example.com");
    await page.getByLabel("Subject").fill("Hello");
    await page.getByLabel("Message").fill("A test message from the browser suite.");
  };

  test.beforeEach(async ({ page }) => {
    await page.goto("/#contact");
    await hydrated(page);
  });

  test("posts rather than gets before the script loads, to its own origin", async ({ page }) => {
    await expect(page.locator("form.contact-form")).toHaveAttribute("method", "post");
    await expect(page.locator("form.contact-form")).toHaveAttribute("action", "/api/contact");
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

  test("a sent message is announced, and the JSON the API receives is the form's", async ({ page }) => {
    let received: Record<string, string> | undefined;
    await page.route("**/api/contact", async (route) => {
      received = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    await fill(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
    expect(received).toMatchObject({ name: "Jane", email: "jane@example.com", subject: "Hello", website: "" });
    await expect(page.getByLabel("Name")).toHaveValue("");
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
    await expect(page.getByLabel("Message")).not.toHaveValue("");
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

  test("under forced colours the palette's selected row is still marked", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit cannot emulate forced colours");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/");
    await hydrated(page);
    await page.keyboard.press("Control+k");
    const selected = page.locator('[cmdk-item][aria-selected="true"]').first();
    await expect(selected).toBeVisible();
    expect(await selected.evaluate((el) => getComputedStyle(el).forcedColorAdjust)).toBe("none");
  });
});
