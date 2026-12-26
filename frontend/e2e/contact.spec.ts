// The contact form in the browser. Its API is answered here, so no message is
// ever sent.
import type { Page } from "@playwright/test";
import { en } from "../src/content/en.ts";
import { SITE } from "../src/content/site.ts";
import { TURNSTILE_SITE_KEY, TURNSTILE_TEST_SITE_KEY, type ContactResponse } from "../src/shared/contact.ts";
import { expect, fakeTurnstile, hydrated, PAGES, script, test, TURNSTILE, watch } from "./support.ts";

const fill = async (page: Page) => {
  await page.getByLabel("Name").fill("Jane");
  await page.getByLabel("Email").fill("jane@example.com");
  await page.getByLabel("Subject").fill("Hello");
  await page.getByLabel("Message", { exact: true }).fill("A test message from the browser suite.");
};

const send = (page: Page) => page.getByRole("button", { name: "Send message" }).click();

// Answers the contact API, and returns what it receives.
const answerApi = async (page: Page, status = 200, body: ContactResponse = { ok: true }) => {
  const received: Record<string, string>[] = [];
  await page.route("**/api/contact", async (route) => {
    received.push(route.request().postDataJSON());
    await route.fulfill({ status, json: body });
  });
  return received;
};

// Opens the page with its scripts held back, as on a slow connection, until
// the function it returns is called.
const openBeforeScripts = async (page: Page) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/assets/*.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  return release;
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

test("the form is as tall with errors as without, on every screen and in both languages", async ({ page }) => {
  const heightOf = () => page.locator(".contact-form").evaluate((form) => form.getBoundingClientRect().height);
  for (const path of ["/", "/it/"]) {
    await page.goto(path);
    await hydrated(page);
    const heights = async () => {
      const seen: Record<number, number> = {};
      for (const width of [320, 390, 640, 768, 1024, 1440, 2560]) {
        await page.setViewportSize({ width, height: 800 });
        seen[width] = Math.round(await heightOf());
      }
      return seen;
    };
    const before = await heights();
    await page.locator("#email").fill("jane@example"); // the longest of its errors
    await page.locator(".contact-form button[type=submit]").click();
    await expect(page.locator(".field__error")).toHaveCount(4);
    expect(await heights(), path).toEqual(before);
  }
});

test("an empty submit marks every field, focuses the first, and sends nothing", async ({ page }) => {
  const received = await answerApi(page);
  await send(page);
  await expect(page.getByLabel("Name")).toBeFocused();
  await expect(page.locator('[aria-invalid="true"]')).toHaveCount(4);
  expect(received).toEqual([]);
});

test("a sent message is announced, the JSON the API receives is the form's with its token, and the next send gets a new one", async ({ page }) => {
  const received = await answerApi(page);
  // The widget's place is above the button, as wide as it is, for this form, with the site's own key
  // on the site itself and Cloudflare's test key anywhere else.
  await page.waitForFunction(() => "turnstileOptions" in window);
  const options = await page.evaluate(() => {
    const { sitekey, action, theme, appearance, size } = (window as unknown as { turnstileOptions: Record<string, unknown> }).turnstileOptions;
    return [sitekey, action, theme, appearance, size];
  });
  const live = new URL(page.url()).origin === SITE.url;
  expect(options).toEqual([live ? TURNSTILE_SITE_KEY : TURNSTILE_TEST_SITE_KEY, "contact", "auto", "interaction-only", "flexible"]);
  await expect(page.locator(".contact-form__footer > .contact-form__check + button")).toHaveCount(1);
  await fill(page);
  await send(page);
  await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
  expect(received[0]).toMatchObject({ name: "Jane", email: "jane@example.com", subject: "Hello", website: "", "cf-turnstile-response": "e2e-token-0" });
  await expect(page.getByLabel("Name")).toHaveValue("");
  await fill(page);
  await send(page);
  await expect.poll(() => received.length).toBe(2);
  expect(received[1]).toMatchObject({ "cf-turnstile-response": "e2e-token-1" });
});

test("text typed before the script loads is counted, kept and sent", async ({ page }) => {
  const problems = await watch(page);
  const received = await answerApi(page);
  const release = await openBeforeScripts(page);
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
  await send(page);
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
  const received = await answerApi(page);
  for (const sent of [1, 2]) {
    await fill(page);
    await expect(page.locator("#message-count")).toHaveText("38 / 5,000 characters");
    await expect(page.locator(".contact-form__status")).toBeEmpty();
    await send(page);
    await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
    expect(received).toHaveLength(sent);
    await expect(page.locator("#message-count")).toHaveText("0 / 5,000 characters");
  }
});

test("a bot that fills the hidden field before the script loads is still told apart", async ({ page }) => {
  const received = await answerApi(page);
  const release = await openBeforeScripts(page);
  await fill(page);
  await page.locator("#website").evaluate((field: HTMLInputElement) => (field.value = "https://spam.example"));
  release();
  await hydrated(page);
  await send(page);
  await expect.poll(() => received.length).toBe(1);
  expect(received[0]).toMatchObject({ name: "Jane", website: "https://spam.example" });
});

test("text the browser puts back with the Back button is counted, kept and sent", async ({ page }) => {
  const received = await answerApi(page);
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
  await send(page);
  await expect.poll(() => received.length).toBe(1);
  expect(received[0]).toMatchObject({ name: "Jane", email: "jane@example.com", subject: "Hello again", message: "Bye." });
});

// When a browser puts the text back depends on its version and on timing, so
// this does it by hand, and then says pageshow as the browser does. The
// setter is the prototype's, because React watches the one on the field.
test("text the browser puts back after the script has loaded is counted, kept and sent", async ({ page }) => {
  const received = await answerApi(page);
  await page.evaluate(() => {
    for (const [id, text] of Object.entries({ name: "Jane", email: "jane@example.com", message: "Put back." })) {
      const field = document.getElementById(id)!;
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, text);
    }
    window.dispatchEvent(new PageTransitionEvent("pageshow"));
  });
  await expect(page.locator("#message-count")).toHaveText("9 / 5,000 characters");
  await page.getByLabel("Subject").fill("Hello");
  await send(page);
  await expect.poll(() => received.length).toBe(1);
  expect(received[0]).toMatchObject({ name: "Jane", email: "jane@example.com", subject: "Hello", message: "Put back.", website: "" });
});

test("a check that cannot load is a warning that offers email, and sends nothing", async ({ page }) => {
  const received = await answerApi(page);
  await page.route(TURNSTILE, (route) => route.abort());
  await page.reload();
  await hydrated(page);
  await fill(page);
  await send(page);
  const status = page.locator(".form-feedback--warning");
  await expect(status).toContainText("could not load");
  await expect(status.getByRole("link")).toHaveAttribute("href", /^mailto:/);
  expect(received).toEqual([]);
});

test("a check that could not load is tried again with the next send", async ({ page }) => {
  const received = await answerApi(page);
  await page.route(TURNSTILE, (route) => route.abort());
  await page.reload();
  await hydrated(page);
  await fill(page);
  await send(page);
  await expect(page.locator(".form-feedback--warning")).toContainText("could not load");
  // The network is back, and the page was not loaded again.
  await page.unroute(TURNSTILE);
  await send(page);
  await expect(page.locator(".contact-form__status")).toContainText("your message is on its way");
  expect(received).toHaveLength(1);
});

test("a check that needs the visitor says so, and sends nothing", async ({ page }) => {
  const received = await answerApi(page);
  await page.route(TURNSTILE, (route) => route.fulfill(script(fakeTurnstile(`setTimeout(() => options["before-interactive-callback"]());`))));
  await page.reload();
  await hydrated(page);
  await fill(page);
  await send(page);
  await expect(page.locator(".form-feedback--error")).toContainText("Complete the check above the button");
  // It has a place of its own only now.
  await expect(page.locator(".contact-form__check")).toHaveAttribute("data-asks");
  expect(received).toEqual([]);
});

test("a token the API refuses is a warning in the API's words", async ({ page }) => {
  await answerApi(page, 403, { ok: false, error: "The check did not pass. Reload the page and try again." });
  await fill(page);
  await send(page);
  await expect(page.locator(".form-feedback--warning")).toContainText("The check did not pass. Reload the page and try again.");
  await expect(page.getByLabel("Message", { exact: true })).not.toHaveValue("");
});

test("a rate limit is a warning that offers email, and keeps what was typed", async ({ page }) => {
  await answerApi(page, 429, { ok: false, error: "Too many messages." });
  await fill(page);
  await send(page);
  const status = page.locator(".form-feedback--warning");
  await expect(status).toContainText("try again in 15 minutes");
  await expect(status.getByRole("link")).toHaveAttribute("href", /^mailto:/);
  await expect(page.getByLabel("Message", { exact: true })).not.toHaveValue("");
});

test("a 400 from the API marks the field it names", async ({ page }) => {
  await answerApi(page, 400, { ok: false, error: "The API's own words.", field: "email" });
  await fill(page);
  await send(page);
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#email-error")).toHaveText(en.words.form.errors.refused);
  await expect(page.locator(".contact-form__status")).toContainText("The API's own words.");
});
