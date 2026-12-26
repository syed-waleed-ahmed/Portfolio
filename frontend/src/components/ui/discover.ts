import { part } from "@/components/ui/ease.ts";
import { SET, wall, type Said } from "@/components/ui/wall.ts";

const NOTE = 1.85; // the comment is written
const END = 2.35;

// Plays CodeWall.tsx, once. `onLive` is told when it is drawn, and when it no
// longer is, because the browser has taken the graphics card back.
export function discover(root: HTMLElement, canvas: HTMLCanvasElement, words: Said, onLive: (live: boolean) => void) {
  const text = root.querySelector(".container")!;
  const build = () => wall(canvas, words, text.getBoundingClientRect().left - canvas.getBoundingClientRect().left);
  const first = build();
  if (!first) return;
  let drawn = first;
  let now = 0;
  let last = 0;
  let frame = 0;

  const show = () => {
    const noted = Math.round(part(now, NOTE, END - 0.05) * words.comment.length);
    // Once it has written, the caret is the one behind the heading.
    drawn.draw({ now, noted, caret: now < SET || now === END ? undefined : now < NOTE ? drawn.at.end : drawn.at.note(noted) });
  };
  const recolour = () => {
    drawn.theme();
    show();
  };
  // Another window is another wall.
  const resized = new ResizeObserver(() => {
    if (canvas.clientWidth === drawn.width && canvas.clientHeight === drawn.height) return;
    drawn = build() ?? drawn;
    show();
  });
  const run = (at: number) => {
    now = Math.min(END, now + (last ? Math.min(0.05, (at - last) / 1000) : 0));
    last = at;
    show();
    if (now < END) frame = requestAnimationFrame(run);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    removeEventListener("turned", recolour);
    canvas.removeEventListener("webglcontextlost", lost);
  };
  const lost = () => {
    stop();
    onLive(false);
  };
  resized.observe(canvas);
  addEventListener("turned", recolour);
  canvas.addEventListener("webglcontextlost", lost);
  frame = requestAnimationFrame(run);
  onLive(true);
  return stop;
}
