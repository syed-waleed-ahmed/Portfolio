// What every browser test starts from: the pages, a context in which nothing
// leaves this computer, and the checks more than one file makes.
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";
import { projects } from "../src/content/projects.ts";

export { expect };

export const ENGLISH = ["/", ...projects.map((project) => `/work/${project.slug}/`)];
export const PAGES = [...ENGLISH, ...ENGLISH.map((path) => `/it${path}`)];

// The analytics beacon (head.ts) is answered here with an empty module, so a
// run loads it under the real CSP but never reports a page view.
export const BEACON = "https://static.cloudflareinsights.com/beacon.min.js";
// Turnstile's script (useTurnstile.ts) is answered with a stand-in that
// issues a token at once and a new one on each reset, so a run loads it from
// its own host under the real CSP and never asks Cloudflare.
export const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
export const fakeTurnstile = (render: string) => `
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
export const script = (body: string) => ({ status: 200, contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" }, body });

// A route a test adds later comes first, so it can give another answer.
// The opening film (public/opening.js) has its own tests; the others start on
// the page itself, as a visitor does who has seen it.
async function prepare(context: BrowserContext, firstVisit: boolean) {
  if (!firstVisit) await context.addInitScript(() => sessionStorage.setItem("opened", ""));
  await context.route(BEACON, (route) => route.fulfill(script("")));
  await context.route(TURNSTILE, (route) => route.fulfill(script(fakeTurnstile(`setTimeout(() => options.callback("e2e-token-0"));`))));
  return context;
}

// For a test that needs a browser set up in its own way.
export const contextWith = async (browser: Browser, options: BrowserContextOptions, firstVisit = false) => prepare(await browser.newContext(options), firstVisit);

export const test = base.extend<{ firstVisit: boolean }>({
  firstVisit: [false, { option: true }],
  context: async ({ context, firstVisit }, use) => {
    await use(await prepare(context, firstVisit));
  },
});

// Console errors (a hydration mismatch is reported there), uncaught
// exceptions and CSP violations, collected from before the first script.
export async function watch(page: Page) {
  const problems: string[] = [];
  const report = (problem: string) => {
    // Firefox reports the fade from page to page (base.css) as an error when
    // it leaves it out, for a page nobody is looking at. The page itself opens.
    if (!problem.includes("Skipped ViewTransition due to document being hidden")) problems.push(problem);
  };
  page.on("console", (message) => {
    if (message.type() === "error") report(message.text());
  });
  page.on("pageerror", (error) => report(error.message));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(`CSP violation: ${event.violatedDirective} blocked ${event.blockedURI || "inline"}`);
    });
  });
  return problems;
}

// React has hydrated once the root carries a React fiber key.
export const hydrated = (page: Page) =>
  expect.poll(() => page.evaluate(() => Object.keys(document.getElementById("root")?.firstElementChild ?? {}).some((key) => key.startsWith("__react")))).toBe(true);

export const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
export const violations = (results: Awaited<ReturnType<AxeBuilder["analyze"]>>) =>
  results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
