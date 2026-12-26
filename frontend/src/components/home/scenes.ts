// What each project does, acted out in characters, for a reader who has never
// written code. A scene is a function of time from 0 to 1 that writes into a
// small grid; at 1 it holds its last picture, which is also what the
// prerendered page shows. What a scene begins with comes down from above, as the
// portrait does. The words are in content/en.ts and content/it.ts.
import { clamp, part, smooth } from "@/components/ui/ease.ts";
import type { Content } from "@/content/en.ts";

const COLUMNS = 36; // and in Work.css, with the rows
const ROWS = 12;
export const LAYERS = ["dim", "ink", "hot"] as const;

type Words = Content["words"]["scenes"];
type Layer = (typeof LAYERS)[number];
type Put = (x: number, y: number, text: string, layer?: Layer) => void;
type Scene = (put: Put, t: number, words: Words) => void;

const typed = (text: string, amount: number) => text.slice(0, Math.round(text.length * amount));
const chance = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

// A request in a chat waits for its day, then reaches the person everywhere.
const reminder: Scene = (put, t, { remindrai: words }) => {
  put(0, 0, typed(words.ask, part(t, 0.05, 0.28)), "ink");
  const week = part(t, 0.32, 0.62);
  words.days.forEach((name, i) => put(i * 8, 3, name, i === 4 && week === 1 ? "hot" : "dim"));
  put(0, 4, "-".repeat(35), "dim");
  put(0, 4, "=".repeat(Math.round(34 * week)), "ink");
  put(Math.round(34 * week), 4, "o", "hot");
  words.channels.forEach((name, i) => {
    const arrived = part(t, 0.65 + i * 0.06, 0.75 + i * 0.06);
    put(0, 7 + i, name, arrived > 0 ? "ink" : "dim");
    put(11, 7 + i, typed(words.due, arrived), "hot");
  });
};

// A question is taken through the pages one by one; the answer comes from the
// ones that speak of it, and is checked against them.
const retrieval: Scene = (put, t, { retrieval: words }) => {
  put(0, 0, typed(words.ask, part(t, 0.05, 0.22)), "ink");
  const useful = [1, 3];
  const at = Math.floor(part(t, 0.26, 0.66) * words.pages.length);
  words.pages.forEach((text, i) => {
    const read = i < at;
    const reading = i === at && t > 0.26;
    const keep = read && useful.includes(i);
    const layer = reading ? "hot" : read && !keep ? "dim" : "ink";
    put(0, 2 + i, `${words.page} ${i + 1}`, layer);
    put(8, 2 + i, text, layer);
    if (keep) put(32, 2 + i, words.yes, "hot");
  });
  put(0, 8, typed(words.answer, part(t, 0.7, 0.84)), "ink");
  put(0, 10, typed(words.checked, part(t, 0.86, 0.97)), "hot");
};

// Two answers are judged, change places, and are judged again.
const judge: Scene = (put, t, { judge: words }) => {
  put(0, 0, words.ask, "ink");
  const swapped = smooth(part(t, 0.46, 0.64));
  const answer = (x: number, number: number, lines: string[], layer: Layer) => {
    put(x, 2, `${words.name} ${number}`, layer);
    lines.forEach((line, row) => put(x, 3 + row, line, layer));
  };
  const won = (t > 0.38 && t < 0.46) || t > 0.8;
  answer(Math.round(19 * (1 - swapped)), 2, words.two, "dim");
  answer(Math.round(19 * swapped), 1, words.one, won ? "hot" : "ink");
  put(0, 8, typed(words.first, part(t, 0.26, 0.38)), "ink");
  put(0, 10, typed(words.again, part(t, 0.7, 0.82)), "hot");
};

// A large field of numbers, in many shades, becomes a small one in few.
const quantize: Scene = (put, t, { small: words }) => {
  const shrunk = part(t, 0.36, 0.76);
  const shades = ".:-=+*#%@";
  const levels = Math.round(8 - 5 * shrunk);
  const wide = Math.round(COLUMNS - 20 * shrunk);
  const high = Math.round(8 - 4 * shrunk);
  put(0, 0, shrunk < 0.5 ? words.big : words.small, "ink");
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const u = x / wide;
      const v = y / high;
      const weight = 0.5 + 0.25 * Math.sin(u * 9 + v * 4) + 0.25 * Math.cos(v * 8 - u * 5) + (chance(x, y) - 0.5) * 0.25 * (1 - shrunk);
      const step = Math.round(clamp(weight) * levels) / levels;
      put(x, 2 + y + Math.round(2 * shrunk), shades[Math.round(step * 8)]!, step > 0.99 ? "hot" : step > 0.4 ? "ink" : "dim");
    }
  }
  put(0, 10, typed(words.runs, part(t, 0.8, 0.95)), "hot");
};

// Columns of numbers settle into the chart they were, and the tallest answers.
const spreadsheet: Scene = (put, t, { sheet: words }) => {
  const heights = [3, 4, 3, 6, 5, 6, 4, 8, 5];
  put(0, 0, typed(words.ask, part(t, 0.05, 0.2)), "ink");
  heights.forEach((height, column) => {
    const x = column * 4;
    const turn = part(t, 0.28 + column * 0.04, 0.46 + column * 0.04);
    const best = height === 8 && t > 0.8;
    for (let row = 0; row < 8; row++) {
      if (turn < 1 && row >= 8 * turn) put(x, 2 + row, String(Math.floor(chance(column, row) * 900) + 100), "dim");
      else if (8 - row <= height) put(x, 2 + row, "###", best ? "hot" : "ink");
    }
    put(x, 10, words.months[column]!, best ? "hot" : "dim");
  });
  put(0, 11, typed(words.answer, part(t, 0.82, 0.95)), "hot");
};

// Three workers take the job in turn, and a report comes out.
const research: Scene = (put, t, { team: words }) => {
  put(0, 0, typed(words.ask, part(t, 0.05, 0.2)), "ink");
  words.jobs.forEach((job, i) => {
    const done = part(t, 0.24 + i * 0.2, 0.44 + i * 0.2);
    const y = 3 + i * 2;
    put(0, y, job, done > 0 ? "ink" : "dim");
    put(21, y, "-".repeat(15), "dim");
    put(21, y, "=".repeat(Math.round(15 * done)), done < 1 ? "hot" : "ink");
  });
  put(0, 10, typed(words.result, part(t, 0.86, 0.97)), "hot");
};

const scenes: Record<string, Scene> = {
  remindrai: reminder,
  "self-correcting-rag": retrieval,
  "llm-as-judge": judge,
  "fastapi-niche-assistant": quantize,
  "ai-workflow-assistant": spreadsheet,
  "multi-agent-research-team": research,
};

export function frame(slug: string, t: number, words: Words): Record<Layer, string> {
  const cells = Array.from({ length: ROWS }, () => Array.from({ length: COLUMNS }, () => ({ char: " ", layer: "dim" as Layer })));
  const put: Put = (x, y, text, layer = "ink") => {
    [...text].forEach((char, i) => {
      const cell = cells[y]?.[x + i];
      if (cell) Object.assign(cell, { char, layer });
    });
  };
  scenes[slug]?.(put, t, words);

  // What it begins with comes down over the first fifth, the lowest row first.
  const down = part(t, 0, 0.2);
  if (down < 1) {
    const first = cells.map((line) => line.splice(0, COLUMNS, ...line.map(() => ({ char: " ", layer: "dim" as Layer }))));
    first.forEach((line, y) =>
      line.forEach(({ char, layer }, x) => {
        const lands = 0.35 + 0.4 * (1 - y / ROWS) + 0.25 * chance(x, 2);
        const above = Math.round((Math.max(0, lands - down) * ROWS) / 0.35);
        const cell = cells[y - above]?.[x];
        if (cell && char !== " ") Object.assign(cell, { char, layer: above ? "hot" : layer });
      })
    );
  }

  const layer = (name: Layer) => cells.map((line) => line.map((cell) => (cell.layer === name ? cell.char : " ")).join("")).join("\n");
  return { dim: layer("dim"), ink: layer("ink"), hot: layer("hot") };
}
