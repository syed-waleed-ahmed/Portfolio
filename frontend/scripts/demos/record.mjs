// Records the projects as they are used, for the demo films:
//
//   node scripts/demos/record.mjs self-correcting-rag
//
// A take is every picture the browser draws with its time, the way of the
// pointer (which is not in the pictures: the film draws its own, large enough
// for a phone) and the moments of interest. It goes to ../demo-takes/<name>/,
// or to the folder in DEMO_TAKES; films.js says which of it is shown.
//
// Four are the hosted demos: each take asks their model one real question.
// ai-workflow-assistant needs an account, so it runs on this computer (its
// README says how) with a throwaway one, whose signed-in state is read from
// ai-workflow-assistant.state.json beside the takes.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const TAKES = process.env.DEMO_TAKES ?? fileURLToPath(new URL("../../../demo-takes/", import.meta.url));
const [WIDTH, HEIGHT] = [1280, 720]; // the page's own size, drawn at half as many pixels again

const eased = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

async function record(name, url, use, storageState) {
  const folder = join(TAKES, name);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "msedge" });
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1.5, colorScheme: "light", storageState });
  const page = await context.newPage();
  const cast = await context.newCDPSession(page);
  const [frames, marks, path] = [[], [], []];
  let began = 0;
  cast.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    cast.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); // the page has closed
    const file = `${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(folder, file), Buffer.from(data, "base64"));
    frames.push([Math.round(metadata.timestamp * 1000 - began), file]);
  });

  const hand = { x: WIDTH * 0.6, y: HEIGHT * 0.55 };
  const now = () => Date.now() - began;
  const wait = (ms) => page.waitForTimeout(ms);
  const session = {
    page,
    wait,
    async start() {
      await page.mouse.move(hand.x, hand.y);
      began = Date.now();
      path.push([0, hand.x, hand.y, 0]);
      await cast.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080 });
    },
    mark: (label) => marks.push({ time: now(), label }),
    async move(x, y) {
      const from = { ...hand };
      for (let i = 1; i <= 40; i++) {
        hand.x = from.x + (x - from.x) * eased(i / 40);
        hand.y = from.y + (y - from.y) * eased(i / 40);
        await page.mouse.move(hand.x, hand.y);
        path.push([now(), hand.x, hand.y, 0]);
        await wait(14);
      }
    },
    async click(target) {
      const box = await target.boundingBox();
      await session.move(box.x + box.width / 2, box.y + box.height / 2);
      await wait(180);
      path.push([now(), hand.x, hand.y, 1]);
      await page.mouse.click(hand.x, hand.y);
    },
    async type(text) {
      for (const letter of text) {
        await page.keyboard.type(letter);
        await wait(25 + Math.random() * 33);
      }
    },
    async scroll(pixels) {
      let done = 0;
      for (let i = 1; i <= 60; i++) {
        const to = pixels * eased(i / 60);
        await page.mouse.wheel(0, to - done);
        done = to;
        await wait(14);
      }
    },
  };
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120_000 });
  try {
    await use(session);
  } finally {
    await cast.send("Page.stopScreencast").catch(() => {});
    writeFileSync(join(folder, "log.json"), JSON.stringify({ name, width: WIDTH, height: HEIGHT, frames, marks, path }));
    await browser.close();
  }
  for (const { time, label } of marks) console.log(`${(time / 1000).toFixed(1)} s  ${label}`);
}

const SLOW = { timeout: 120_000 }; // a free server that was asleep, or a model with a queue

const uses = {
  "fastapi-niche-assistant": () =>
    record("fastapi", "https://fastapi-assistant-edge.fastapi-assistant-edge.workers.dev/", async ({ page, start, mark, wait, click, type }) => {
      const question = page.getByPlaceholder(/Ask a FastAPI question/);
      await question.waitFor(SLOW);
      await wait(3000);
      await start();
      await wait(1500);
      await click(question);
      await type("How do I read a path parameter as an integer?");
      await wait(400);
      mark("sent");
      await click(page.getByRole("button", { name: "Send" }));
      await page.getByText(/tok\/s/).waitFor(SLOW);
      mark("answered");
      await wait(5000);
    }),
  "self-correcting-rag": () =>
    record("scrag", "https://scrag-web.onrender.com/", async ({ page, start, mark, wait, click, type, scroll }) => {
      await page.getByText("API online").waitFor(SLOW);
      await wait(2500);
      await start();
      await wait(1500);
      await click(page.getByPlaceholder(/How does hybrid search/));
      await type("When does the pipeline correct its own answer?");
      await wait(400);
      mark("sent");
      await click(page.getByRole("button", { name: "Ask", exact: true }).last());
      await page
        .getByText(/graded/)
        .first()
        .waitFor(SLOW);
      await wait(3000);
      await scroll(420);
      mark("graded");
      await wait(3500);
      await scroll(520);
      mark("answer");
      await wait(3500);
    }),
  "llm-as-judge": () =>
    record("judge", "https://llm-as-judge.streamlit.app/~/+/", async ({ page, start, mark, wait, move, click, scroll }) => {
      await page.getByText("Playground").first().click(SLOW);
      await page.getByText("Load an example").first().waitFor(SLOW);
      await wait(3500);
      await start();
      await wait(1200);
      await click(page.getByText("Safety", { exact: true }).first());
      await wait(4500);
      // The switch is in the sidebar, below the fold.
      await move(150, 560);
      await scroll(330);
      mark("swap");
      await click(page.getByText("Mitigate position bias").first());
      await wait(2500);
      await move(760, 480);
      await scroll(520);
      mark("compare");
      await click(page.getByRole("button", { name: "Compare", exact: true }).first());
      await page
        .getByText(/preferred overall|tie/i)
        .first()
        .waitFor(SLOW);
      await move(760, 400);
      await wait(3500);
      await scroll(430);
      mark("verdict");
      await wait(2500);
      await scroll(420);
      mark("reasons");
      await wait(4000);
    }),
  "ai-workflow-assistant": () =>
    record(
      "aiwf",
      "http://localhost:3000/app/analyses/new",
      async ({ page, start, mark, wait, move, click, type, scroll }) => {
        const sample = page.getByRole("button", { name: /Try the sample dataset/ });
        await sample.waitFor(SLOW);
        await wait(2500);
        await start();
        await wait(1300);
        await click(sample);
        const question = page.getByPlaceholder(/What would you like/);
        await question.waitFor(SLOW);
        await wait(1200);
        await click(question);
        await type("Which region brings in the most money, and which one the least?");
        await wait(500);
        await click(page.getByRole("button", { name: /Start analysis/ }));
        mark("sent");
        await page
          .getByText(/verified against/)
          .first()
          .waitFor(SLOW);
        mark("verified");
        await wait(5000);
        await move(760, 430);
        await scroll(520);
        mark("figures");
        await wait(3500);
      },
      join(TAKES, "ai-workflow-assistant.state.json")
    ),
  "multi-agent-research-team": () =>
    record("team", "https://multi-agent-research-team-aasz.onrender.com", async ({ page, start, mark, wait, click, type, scroll }) => {
      const topic = page.getByPlaceholder(/What do you want to research/);
      await topic.waitFor(SLOW);
      await wait(3000);
      await start();
      await wait(1500);
      await click(topic);
      await type("How does coffee keep programmers awake?");
      await wait(500);
      await click(page.getByRole("button", { name: /Start research/ }));
      mark("sent");
      await page.getByText("3 of 3 finished").waitFor(SLOW);
      mark("finished");
      await wait(2500);
      await scroll(620);
      mark("report");
      await wait(3000);
      await scroll(700);
      await wait(2200);
    }),
};

const use = uses[process.argv[2]];
if (!use) throw new Error(`Say which: ${Object.keys(uses).join(", ")}`);
await use();
