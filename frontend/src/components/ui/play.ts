import { gone, playing } from "@/components/home/follow.ts";
import { smooth } from "@/components/ui/ease.ts";
import { free, way, whenMoved } from "@/components/ui/moved.ts";
import { reel, type View } from "@/components/ui/reel.ts";
import { byFinger, lessMotion } from "@/later.ts";

export interface Cut {
  // The pictures at which each step beside the film begins, and the last one.
  beats: readonly number[];
  // What the camera comes up to during the last step.
  near?: View;
}

const QUIET = 120; // milliseconds the page has stood still for before anything is prepared
const LONG = 100; // and at most so many are waited for it, for each step, once the scene is near

const saves = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

// Under a finger the films of a page are asked for as soon as somebody scrolls it, one
// after the other, so that each is there before its scene is, over a slow line too.
const films = new Map<HTMLElement, () => Promise<unknown>>();
function inTurn(canvas: HTMLElement, load: () => Promise<unknown>) {
  if (!films.size) {
    const scrolled = async () => {
      const order = [...films].sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      for (const [, load] of order) await load().catch(() => {});
    };
    addEventListener("scroll", () => void scrolled(), { once: true, passive: true });
  }
  films.set(canvas, load);
}

// A moment for a step that takes one, and for no other in the same frame: no scene
// plays, and the page is not on the move, unless a film is wanted by now.
const wanted = new Set<HTMLElement>();
const stood = { at: 0, since: 0 };
let turn = Promise.resolve();
const calm = () =>
  (turn = turn.then(async () => {
    const from = performance.now();
    for (;;) {
      await free();
      const now = performance.now();
      if (scrollY !== stood.at) Object.assign(stood, { at: scrollY, since: now });
      if (!way.on && ((!playing.size && now - stood.since > QUIET) || (wanted.size && now - from > LONG))) return;
    }
  }));

// Prepares a film once its scene is less than a window away, or two where a finger
// throws the page, and keeps it where the scene is: each step takes the same
// scroll, however long it is on film. A scene that plays by itself does not wait
// for ever, and does not change its picture half way: a film that comes later than
// that takes the place of its last picture when the scene is at its end, or out of
// sight, and plays the next time. `onLive` is told when it is drawn, and when it no
// longer is, because the browser has taken the graphics card back.
export function play(canvas: HTMLCanvasElement, url: string, words: string, { beats, near = [0.5, 0.5, 1] }: Cut, onLive: (live: boolean) => void) {
  const scene = canvas.closest<HTMLElement>(".stage")!;
  const box = canvas.parentElement!;
  const still = lessMotion();
  const finger = byFinger();
  let left = false;
  let stop = () => {};
  let busy = false;
  let strip: Promise<Blob> | undefined;

  const load = async () => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(url);
    return answer.blob();
  };
  const start = async () => {
    // Taken apart beside the page and not in the middle of a scroll, where it
    // costs a tenth of a second, and on a phone half of one. Of an image element
    // the browser would do it there.
    const bytes = await (strip ??= load());
    const moment = finger ? calm : free;
    await moment();
    const sheet = await createImageBitmap(bytes, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    await moment();
    const film = left ? null : await reel(canvas, sheet, words, moment);
    sheet.close();
    strip = undefined;
    if (!film || left) return;
    const at = () => (still ? 1 : gone(scene));
    const draw = (gone: number) => {
      const part = gone * (beats.length - 1);
      const step = Math.min(beats.length - 2, Math.floor(part));
      const [x, y, times] = near;
      film.show(beats[step]! + (beats[step + 1]! - beats[step]!) * (part - step), [x, y, 1 + (times - 1) * smooth(Math.max(0, part - beats.length + 2))]);
    };
    let live = false;
    const show = () => {
      const gone = at();
      if (!live && finger && gone > 0 && gone < 1) return;
      draw(gone);
      if (!live) onLive((live = true));
    };
    let wide = canvas.clientWidth;
    const resized = new ResizeObserver(() => {
      if (!canvas.clientWidth || wide === canvas.clientWidth) return;
      wide = canvas.clientWidth;
      film.layout();
      show();
    });
    // A phone takes it for another app, and gives it back.
    const lost = (event: Event) => {
      event.preventDefault();
      stop();
      onLive(false);
    };
    if (wide) film.layout();
    resized.observe(canvas);
    addEventListener("turned", show); // the theme, too
    canvas.addEventListener("webglcontextlost", lost);
    if (finger) scene.addEventListener("goes", show);
    const unfollow =
      still || finger
        ? () => scene.removeEventListener("goes", show)
        : whenMoved(() => {
            const gone = at();
            return () => draw(gone);
          });
    stop = () => {
      unfollow();
      resized.disconnect();
      removeEventListener("turned", show);
      canvas.removeEventListener("webglcontextlost", lost);
    };
    if (wide) show();
  };

  // Where it cannot be loaded the last picture stays, until the scene comes near again.
  const prepare = async () => {
    if (busy || left) return;
    busy = true;
    box.toggleAttribute("data-soon", true); // what its scene waits for (follow.ts)
    await start().catch(() => {
      strip = undefined;
      busy = false;
    });
    wanted.delete(canvas);
    await free();
    box.removeAttribute("data-soon");
  };
  const again = () => {
    busy = false;
    void prepare();
  };
  const soon = new IntersectionObserver(
    (entries) => {
      wanted.delete(canvas);
      if (!entries.at(-1)!.isIntersecting) return;
      if (!busy || strip) wanted.add(canvas);
      void prepare();
    },
    { rootMargin: finger ? "200%" : "100%" }
  );
  if (finger && !still) {
    if (saves()) return () => {};
    // Small, and what stands there until the film does.
    box.querySelector("img")!.loading = "eager";
    inTurn(canvas, () => {
      void prepare();
      return strip ?? Promise.resolve();
    });
  }
  soon.observe(scene);
  canvas.addEventListener("webglcontextrestored", again);
  return () => {
    left = true;
    soon.disconnect();
    canvas.removeEventListener("webglcontextrestored", again);
    films.delete(canvas);
    stop();
  };
}
