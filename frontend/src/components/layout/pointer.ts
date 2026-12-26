import { colourOf, type Colour } from "@/components/ui/gl.ts";

// The pointer, in the site's own hand: an arrow, a hand over what can be
// pressed and the I of a text, set dot by dot in the colours of the theme that
// is on. It is the browser's own cursor with another picture (base.css), so it
// is as fast as ever and never drawn by the page. Where there is a finger and
// no pointer nothing is loaded.

const DOT = 2; // pixels, a dot of the picture

// "o" is filled and "x" is its edge.
const ARROW = `
x
xx
xox
xoox
xooox
xoooox
xooooox
xoooooox
xooooooox
xoooooxxxx
xooxoox
xox xoox
xx  xoox
x    xoox
     xoox
      xx`;

const HAND = `
    xx
   xoox
   xoox
   xoox
   xooxxx
   xooxooxxx
   xooxooxooxx
 xxxooxooxooxox
xooxooooooooxox
xooooooooooooox
 xooooooooooooox
  xooooooooooox
  xoooooooooox
   xooooooooox
    xoooooooox
    xxxxxxxxxx`;

const TEXT = `
xxx xxx
xooxoox
xxxoxxx
  xox
  xox
  xox
  xox
  xox
  xox
  xox
  xox
xxxoxxx
xooxoox
xxx xxx`;

// As a cursor: the picture, and the point of it that points. It is written as
// SVG and not taken from a canvas, which gives noise in a browser that keeps a
// visitor from being recognised by what theirs draws.
function cursor(picture: string, fill: Colour, edge: Colour, [x, y]: [number, number], otherwise: string) {
  const rows = picture.slice(1).split("\n");
  const [wide, high] = [Math.max(...rows.map((row) => row.length)), rows.length];
  const layer = (dots: RegExp, colour: Colour) => {
    const runs = rows.flatMap((row, down) => [...row.matchAll(dots)].map((run) => `M${run.index} ${down}h${run[0].length}v1h-${run[0].length}z`));
    return `<path fill="rgb(${colour.map((part) => Math.round(part * 255)).join(",")})" d="${runs.join("")}"/>`;
  };
  // The edge lies under all of it, so that nothing shows between the two.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${wide * DOT}" height="${high * DOT}" viewBox="0 0 ${wide} ${high}" shape-rendering="crispEdges">` +
    `${layer(/\S+/g, edge)}${layer(/o+/g, fill)}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x * DOT} ${y * DOT}, ${otherwise}`;
}

export function pointer() {
  const root = document.documentElement;
  // Drawn once for each theme. What stands on the root is taken on by every element,
  // so it is set together with the theme, ahead of whatever asks the browser for a
  // colour of the new one: the page is worked out once that way.
  const drawn = new Map<string, Record<string, string>>();
  let theme = "";

  const make = () => {
    const [accent, ground, ink] = ["--color-accent", "--color-surface", "--color-ink-strong"].map((token) => colourOf(root, token)) as [Colour, Colour, Colour];
    return {
      "--cursor": cursor(ARROW, accent, ground, [0, 0], "auto"),
      "--cursor-hand": cursor(HAND, accent, ground, [4.5, 0], "pointer"),
      "--cursor-hand-on": cursor(HAND, ink, ground, [4.5, 0], "pointer"), // over a thing that is in the accent itself
      "--cursor-text": cursor(TEXT, accent, ground, [3.5, 7], "text"),
    };
  };
  const draw = () => {
    if (root.dataset.theme === theme) return;
    theme = root.dataset.theme!;
    const hands = drawn.get(theme) ?? make();
    drawn.set(theme, hands);
    for (const [name, value] of Object.entries(hands)) root.style.setProperty(name, value);
  };
  draw();
  addEventListener("turned", draw, true);
  return () => {
    removeEventListener("turned", draw, true);
    for (const name of Object.keys(drawn.get(theme)!)) root.style.removeProperty(name);
  };
}
