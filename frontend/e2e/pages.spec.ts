// Every page as a browser runs it, under the production headers.
import AxeBuilder from "@axe-core/playwright";
import { projects } from "../src/content/projects.ts";
import { PERSON, SITE } from "../src/content/site.ts";
import { RETIRED } from "../src/routes.ts";
import { axe, BEACON, contextWith, expect, hydrated, LANGUAGES, PAGES, pagesOf, test, TURNSTILE, unfold, violations, watch } from "./support.ts";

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
    const turnstile = path.includes("/work/") ? undefined : page.waitForRequest((request) => request.url() === TURNSTILE);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await turnstile;
    await page.waitForLoadState("networkidle");
    expect(problems).toEqual([]);
    // Turnstile only on the page with the form, once it is near.
    expect(foreign).toEqual(path.includes("/work/") ? [BEACON] : [BEACON, TURNSTILE]);
    expect(await context.cookies()).toEqual([]);
    await expect(page.locator("h1")).toHaveCount(1);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`${path} has no axe violations and all text at 7:1, ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      await hydrated(page);
      // Over a canvas axe cannot tell a text's contrast and says nothing. The
      // code behind the page keeps clear of text, so the page's own colour is
      // what the text stands on.
      await page.evaluate(() => document.querySelector(".flow")!.remove());
      expect(violations(await axe(page).analyze())).toEqual([]);
      // What a case study folds away is checked too, and the page holds with it open.
      await unfold(page);
      expect(violations(await axe(page).analyze())).toEqual([]);
      expect(violations(await new AxeBuilder({ page }).withRules(["color-contrast-enhanced"]).analyze())).toEqual([]);
    });
  }
}

test("each page downloads its own chunk and no other page's", async ({ page }) => {
  const chunks = { home: /\/HomePage-/, missing: /\/NotFoundPage-/, remindrai: /\/remindrai-/ };
  for (const [path, own] of [
    ["/", "home"],
    ["/no-such-page", "missing"],
    ["/work/remindrai/", "remindrai"],
  ] as const) {
    const scripts: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith(".js")) scripts.push(request.url());
    });
    await page.goto(path);
    await hydrated(page);
    for (const [name, pattern] of Object.entries(chunks)) {
      expect(
        scripts.some((url) => pattern.test(url)),
        `${path} and the ${name} chunk`
      ).toBe(name === own);
    }
    page.removeAllListeners("request");
  }
});

// One line says hello and gives the full name and the role, as drawn text and
// not text kept for search engines alone.
test("the home page's heading greets with the full name and the role, then says what the work is", async ({ page }) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(new RegExp(`^hi, I'm ${PERSON.name}, ${PERSON.title}\\. I build `));
  expect((await heading.locator(".hero__greeting").boundingBox())?.height).toBeGreaterThanOrEqual(14);
});

test("the sitemap gives each page the day its own content last changed", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const lastmod = Object.fromEntries(
    [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(([, loc, day]) => [new URL(loc!).pathname, day])
  );
  expect(lastmod).toEqual(
    Object.fromEntries(
      ["", "/it"].flatMap((prefix) => [[`${prefix}/`, SITE.updated], ...projects.map((project) => [`${prefix}/work/${project.slug}/`, project.updated])])
    )
  );
});

// The home page has the contact section just before, so there the address is not
// given a second time (components/layout/SiteFooter.tsx).
test("every page is signed with a comment, the way to its source and, but for the home page, a way to write", async ({ page }) => {
  for (const { root, content } of LANGUAGES) {
    const { asides, footer } = content.words;
    for (const path of pagesOf(root)) {
      await page.goto(path);
      const end = page.locator(".site-footer__line");
      await expect(end.locator(".aside"), path).toHaveText(asides.footer);
      const links = end.getByRole("link");
      expect(await links.evaluateAll((links) => links.map((link) => link.getAttribute("href"))), path).toEqual([
        SITE.repository,
        ...(path === root ? [] : [`mailto:${PERSON.email}`]),
      ]);
      // The joke is followed by what it leads to, for whoever does not see where it stands.
      await expect(links.first(), path).toHaveAccessibleName(new RegExp(`^git blame waleed ?, ${footer.source}`));
      if (path !== root) await expect(links.last(), path).toHaveAccessibleName(/^sudo hire waleed ?, ./);
    }
  }
});

// The day is for search engines, in the head and in the sitemap.
test("no page shows the day its content was last changed", async ({ browser }) => {
  const context = await contextWith(browser, { javaScriptEnabled: false });
  const page = await context.newPage();
  const forms = (["short", "medium", "long"] as const).flatMap((dateStyle) =>
    [SITE.updated, ...projects.map(({ updated }) => updated)].flatMap((day) =>
      ["en-GB", "en-US", "it-IT"].map((locale) => new Date(day).toLocaleDateString(locale, { dateStyle, timeZone: "UTC" }))
    )
  );
  const days = [...new Set([...forms, SITE.updated])];
  for (const path of [...PAGES, "/no-such-page"]) {
    await page.goto(path);
    const text = await page.locator("body").evaluate((body) => {
      for (const script of body.querySelectorAll("script")) script.remove();
      return body.textContent;
    });
    expect(
      days.filter((day) => text!.includes(day)),
      path
    ).toEqual([]);
  }
  await context.close();
});

test("each page's social card is served as a PNG, and a case study's is its own", async ({ request }) => {
  for (const path of PAGES) {
    const html = await (await request.get(path)).text();
    const card = new URL(html.match(/<meta property="og:image" content="([^"]+)"/)![1]!).pathname;
    const slug = path.match(/work\/([^/]+)/)?.[1];
    expect(card).toBe(slug ? `/images/og/${slug}.png` : "/images/og-card.png");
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

test("on a laptop the 404 page is whole in the window, its last line over the dock", async ({ page }) => {
  for (const [width, height] of [
    [1024, 768],
    [1280, 720],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const { root } of LANGUAGES) {
      await page.goto(`${root}no-such-page`);
      const at = `${root} at ${width}`;
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${at} scrolls`).toBe(0);
      const dock = (await page.locator(".dock__bar").boundingBox())!;
      const line = (await page.locator("footer p").first().boundingBox())!;
      expect(line.y + line.height, at).toBeLessThanOrEqual(dock.y);
      // And there is no hole under the last line.
      expect(dock.y - (line.y + line.height), at).toBeLessThan(height / 10);
    }
  }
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
