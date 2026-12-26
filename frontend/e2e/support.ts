// What every browser test starts from: the pages, a context in which nothing
// leaves this computer, and the checks more than one file makes.
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { it } from "../src/content/it.ts";
import { projects } from "../src/content/projects.ts";

export { expect };

export const ENGLISH = ["/", ...projects.map((project) => `/work/${project.slug}/`)];
export const PAGES = [...ENGLISH, ...ENGLISH.map((path) => `/it${path}`)];
// Where each language's pages begin, and what they say.
export const LANGUAGES = [
  { root: "/", content: en },
  { root: "/it/", content: it },
] as const;
export const pagesOf = (root: string) => PAGES.filter((path) => path.startsWith("/it/") === (root === "/it/"));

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

// The pixels of a part of the window, row by row, each as a colour the browser would write.
export async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const picture = await page.screenshot({ clip });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const { width, height } = image;
    const pen = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d")!;
    pen.drawImage(image, 0, 0);
    const { data: bytes } = pen.getImageData(0, 0, width, height);
    return Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (_, x) => `rgb(${bytes.slice((y * width + x) * 4, (y * width + x) * 4 + 3).join(", ")})`)
    );
  }, picture.toString("base64"));
}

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

// For a test that asks where things are, and not what they look like: the page is
// laid out as ever and not painted. A machine without a graphics card needs a tenth of a
// second and more to paint one picture, and some tests take a thousand.
export const unpainted = (page: Page) => page.evaluate(() => void (document.body.style.visibility = "hidden"));

// React has hydrated once the root carries a React fiber key.
export const hydrated = (page: Page) =>
  expect.poll(() => page.evaluate(() => Object.keys(document.getElementById("root")?.firstElementChild ?? {}).some((key) => key.startsWith("__react")))).toBe(true);

// A test browser draws without a graphics card, which the site declines
// (inSoftware in components/ui/gl.ts). This lets it draw all the same, and notes
// when each canvas was drawn, by its class or its parent's.
export const drawsAnyway = (page: Page) =>
  page.addInitScript(() => {
    WebGL2RenderingContext.prototype.getExtension = () => null;
    const parameter = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      return name === this.RENDERER ? "WebKit WebGL" : parameter.call(this, name);
    };
    const context = HTMLCanvasElement.prototype.getContext as (kind: string, options?: object) => RenderingContext | null;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) {
      return context.call(this, kind, { ...options, failIfMajorPerformanceCaveat: false });
    } as typeof HTMLCanvasElement.prototype.getContext;
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    const drawings: Record<string, number[]> = {};
    Object.assign(window, { drawings });
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      const canvas = this.canvas as HTMLCanvasElement;
      (drawings[canvas.className || canvas.parentElement!.className] ??= []).push(performance.now());
      draw.apply(this, args);
    };
  });
export const drawingsOf = (page: Page, canvas: string) =>
  page.evaluate((canvas) => (window as unknown as { drawings: Record<string, number[]> }).drawings[canvas] ?? [], canvas);
export const hasWebGL = (page: Page) => page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")));

// What a case study folds away (components/case-study/CaseStudy.tsx), all of it open.
export const unfold = (page: Page) => page.locator("details").evaluateAll((folds) => folds.forEach((fold) => ((fold as HTMLDetailsElement).open = true)));

export const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
export const violations = (results: Awaited<ReturnType<AxeBuilder["analyze"]>>) =>
  results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
