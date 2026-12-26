import { smooth } from "@/components/ui/ease.ts";
import { colourOf, type Colour } from "@/components/ui/gl.ts";
import { whenMoved } from "@/components/ui/moved.ts";
import { lessMotion } from "@/later.ts";

// Each theme has two grounds, both dark or both light, and the page goes from
// the one to the other as it is scrolled: once at every element that has
// data-turn, while that element comes up the window. The code behind the page
// draws the change, spreading from the pointer (flow.ts); where there is no
// such code the one colour fades into the other. Every word is as strong on
// both grounds, so nothing written has to change with them.
//
// The visitor can change the theme itself by the small world in the dock: the
// other one spreads from there over the window.

const THEMES = ["dark", "light"] as const;
const FROM = 0.95; // of the window's height: where an element is as the change begins
const TO = 0.35; // and where it is when it is done
const SPREAD = 700; // milliseconds for the other theme to fill the window
const BLOCK = 24; // pixels: the edge it spreads with is made of blocks
const STEPS = 48; // round that edge

// Where the page is between two grounds at this moment.
export const ground = { from: [0, 0, 0] as Colour, to: [0, 0, 0] as Colour, part: 0 };

// How far the page has gone over to an element, from 0 to 1. Neither anything
// before the first scroll nor anything left at the last one.
export function passage(part: Element) {
  const { top } = part.getBoundingClientRect();
  const rest = Math.max(0, document.documentElement.scrollHeight - innerHeight - scrollY);
  const first = Math.min(innerHeight * FROM, top + scrollY);
  const last = Math.max(innerHeight * TO, top - rest);
  return Math.min(1, Math.max(0, (first - top) / Math.max(1, first - last)));
}

// A round of blocks about a point, as a clip path. Every round has as many
// corners as the next, so a browser can go from one to the other.
function round(x: number, y: number, radius: number) {
  const corners = [];
  const block = (side: number) => Math.round((side * radius) / BLOCK) * BLOCK;
  let down = 0;
  for (let i = 0; i <= STEPS; i++) {
    const angle = (i / STEPS) * 2 * Math.PI;
    const across = x + block(Math.cos(angle));
    corners.push(`${across}px ${y + down}px`, `${across}px ${y + (down = block(Math.sin(angle)))}px`);
  }
  return `polygon(${corners.join(", ")})`;
}

export function turn(world: SVGElement, pressed: boolean) {
  const root = document.documentElement;
  const still = lessMotion();
  const system = matchMedia("(prefers-color-scheme: dark)");
  const parts = [...document.querySelectorAll<HTMLElement>("[data-turn]")];
  const metas = [...document.querySelectorAll<HTMLMetaElement>("meta[name='theme-color']")];
  const button = world.closest("button")!;
  let grounds: Colour[] = [];
  let shown = "";
  let spreading = false;

  const read = () => {
    grounds = ["--color-bg", "--color-bg-turned"].map((token) => colourOf(root, token));
    shown = "";
  };

  const look = () => {
    const turns = parts.reduce((sum, part) => sum + (still ? Math.round(passage(part)) : passage(part)), 0);
    const under = Math.floor(turns);
    ground.part = smooth(turns - under);
    ground.from = grounds[under % 2]!;
    ground.to = grounds[(under + 1) % 2]!;
    const colour = `rgb(${ground.from.map((from, i) => Math.round((from + (ground.to[i]! - from) * ground.part) * 255)).join(" ")})`;
    // The last steps to a ground are too small to see, and it has to arrive all the same.
    const state = `${colour} ${ground.part ? "on the way" : "there"}`;
    if (state === shown) return;
    return () => {
      shown = state;
      root.style.backgroundColor = colour;
      if (!ground.part) for (const meta of metas) meta.content = colour;
      dispatchEvent(new Event("turned"));
    };
  };

  const show = (theme: string) => {
    root.dataset.theme = theme;
    read();
    look()?.();
    // Between two grounds as well: the browser's bar is not left in the other theme.
    for (const meta of metas) meta.content = root.style.backgroundColor;
  };
  const spread = (theme: string) => {
    // Pressed again before the window is full, it changes at once.
    if (still || spreading || !document.startViewTransition) return show(theme);
    spreading = true;
    root.dataset.spreads = "";
    const { left, top, width, height } = button.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.1;
    const transition = document.startViewTransition(() => show(theme));
    transition.finished.finally(() => {
      spreading = false;
      delete root.dataset.spreads;
    });
    transition.ready
      .then(() =>
        root.animate(
          { clipPath: Array.from({ length: 24 }, (_, i) => round(x, y, far * (i / 23) ** 1.6)) },
          { duration: SPREAD, pseudoElement: "::view-transition-new(root)" }
        )
      )
      .catch(() => {}); // the window was hidden, and the theme has changed all the same
  };

  // A choice that is what the system says anyway is no choice: the page goes
  // back to following the system.
  const own = () => (system.matches ? "dark" : "light");
  const press = () => {
    const theme = THEMES[root.dataset.theme === "dark" ? 1 : 0];
    try {
      if (theme === own()) localStorage.removeItem("theme");
      else localStorage.setItem("theme", theme);
    } catch {
      // Storage is off: the choice holds for this page.
    }
    spread(theme);
  };
  const follow = () => {
    try {
      show(localStorage.getItem("theme") ?? own());
    } catch {
      show(own());
    }
  };

  addEventListener("storage", follow); // changed in another tab
  system.addEventListener("change", follow);
  button.addEventListener("click", press);
  follow(); // the system may have changed while this was loading
  const stop = whenMoved(look);
  if (pressed) press();

  return () => {
    stop();
    removeEventListener("storage", follow);
    system.removeEventListener("change", follow);
    button.removeEventListener("click", press);
  };
}
