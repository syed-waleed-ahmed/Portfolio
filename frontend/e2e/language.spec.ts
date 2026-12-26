// The site in English and Italian: which one a first visit opens, and that a
// choice is kept.
import { contextWith, expect, hydrated, test } from "./support.ts";

const path = (url: string) => new URL(url).pathname;

test.describe("a browser in Italian", () => {
  test.use({ locale: "it-IT" });

  test("opens the Italian page, whichever page it asks for", async ({ page }) => {
    for (const [asked, given] of [
      ["/", "/it/"],
      ["/work/remindrai/", "/it/work/remindrai/"],
    ] as const) {
      await page.goto(asked);
      await expect.poll(() => path(page.url())).toBe(given);
      await expect(page.locator("html")).toHaveAttribute("lang", "it");
    }
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Costruisco applicazioni LLM");
  });

  test("stays in English once the visitor chooses it", async ({ page }) => {
    await page.goto("/work/llm-as-judge/");
    await expect.poll(() => path(page.url())).toBe("/it/work/llm-as-judge/");
    await hydrated(page);
    await page.getByRole("banner").getByRole("link", { name: "English" }).click();
    await expect.poll(() => path(page.url())).toBe("/work/llm-as-judge/");
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("I build LLM applications");
    expect(path(page.url())).toBe("/");
  });

  test("gets the 404 page in Italian", async ({ page }) => {
    const response = await page.goto("/it/nessuna-pagina");
    expect(response!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Questa pagina non esiste.");
  });

  test("the form says what is wrong in Italian", async ({ page }) => {
    await page.goto("/it/");
    await hydrated(page);
    await page.getByRole("button", { name: "Invia il messaggio" }).click();
    await expect(page.locator("#email-error")).toHaveText("Da compilare");
  });
});

test("a browser in any other language opens the English page, and can switch", async ({ browser }) => {
  for (const locale of ["en-GB", "de-DE"]) {
    const context = await contextWith(browser, { locale });
    const page = await context.newPage();
    await page.goto("/");
    await hydrated(page);
    expect(path(page.url())).toBe("/");
    await page.getByRole("banner").getByRole("link", { name: "Italiano" }).click();
    await expect.poll(() => path(page.url())).toBe("/it/");
    // Back is back, whatever was chosen since.
    await page.goBack();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(path(page.url())).toBe("/");
    // The choice holds on the next visit to an English address.
    await page.goto("/work/remindrai/");
    await expect.poll(() => path(page.url())).toBe("/it/work/remindrai/");
    await context.close();
  }
});

test("each page names itself in both languages, and so does the sitemap", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  // What a page's head or its place in the sitemap says of its languages.
  const named = (text: string) => Object.fromEntries([...text.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, path(href!)]));
  for (const [english, italian] of [
    ["/", "/it/"],
    ["/work/remindrai/", "/it/work/remindrai/"],
  ] as const) {
    for (const own of [english, italian]) {
      const html = await (await request.get(own)).text();
      const both = { en: english, it: italian, "x-default": english };
      expect(named(html.slice(0, html.indexOf("</head>"))), own).toEqual(both);
      expect(named(sitemap.split("<url>").find((entry) => new RegExp(`<loc>https://[^/]+${own}</loc>`).test(entry))!), own).toEqual(both);
      expect(path(html.match(/<link rel="canonical" href="([^"]+)"/)![1]!)).toBe(own);
    }
  }
});
