// Every page as a browser runs it, under the production headers.
import AxeBuilder from "@axe-core/playwright";
import { projects } from "../src/content/projects.ts";
import { PERSON, SITE } from "../src/content/site.ts";
import { RETIRED } from "../src/routes.ts";
import { axe, BEACON, expect, hydrated, PAGES, test, TURNSTILE, violations, watch } from "./support.ts";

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
