// A page whose own script did not load (src/startOver.ts), and a page that is
// older than the site (src/stayCurrent.ts).
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Browser, Page } from "@playwright/test";
import { BEACON, contextWith, expect, hydrated, test } from "./support.ts";

// The page and its files, with another answer for that script for as long as
// `instead` is set, under the headers of the host: the browser may keep it
// for a year. Playwright turns the browser's cache off when a test answers a
// request, so this is a server of its own, visited from a context without
// the routes of support.ts. The beacon's address is taken out of the page instead.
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
  const context = await contextWith(browser, {});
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

// The site changes while the page is open: the host now names another script.
const release = async (page: Page) => {
  await page.route("/", async (route) => {
    const answer = await route.fetch();
    await route.fulfill({ response: answer, body: (await answer.text()).replace(/(src="\/assets\/index-)/, "$1next-") });
  });
  await page.evaluate(() => {
    document.documentElement.dataset.old = "";
  });
};
const comeBack = (page: Page) => page.evaluate(() => void dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));

test("a page brought back after a release is replaced by the new one", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await comeBack(page);
  await page.waitForTimeout(500);
  await release(page);
  const reloaded = page.waitForEvent("domcontentloaded");
  await comeBack(page);
  await reloaded;
  expect(await page.evaluate(() => document.documentElement.dataset.old)).toBeUndefined();
});

test("a release never takes away a message that has been started", async ({ page }) => {
  await page.goto("/");
  await hydrated(page);
  await page.getByLabel("Message", { exact: true }).fill("Hello");
  await release(page);
  await comeBack(page);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => document.documentElement.dataset.old)).toBe("");
});
