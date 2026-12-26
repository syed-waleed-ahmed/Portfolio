import { gone } from "@/components/home/follow.ts";
import { smooth } from "@/components/ui/ease.ts";
import { whenMoved } from "@/components/ui/moved.ts";
import { reel, type View } from "@/components/ui/reel.ts";
import { lessMotion } from "@/later.ts";

export interface Cut {
  // The pictures at which each step beside the film begins, and the last one.
  beats: readonly number[];
  // What the camera comes up to during the last step.
  near?: View;
}

// Loads a film once its scene is less than a window away, and keeps it where
// the scene is: each step takes the same scroll, however long it is on film.
// `onLive` is told when it is drawn, and when it no longer is, because the browser
// has taken the graphics card back.
export function play(canvas: HTMLCanvasElement, url: string, words: string, { beats, near = [0.5, 0.5, 1] }: Cut, onLive: (live: boolean) => void) {
  const scene = canvas.closest<HTMLElement>(".stage")!;
  const still = lessMotion();
  const strip = new Image();
  let left = false;
  let stop = () => {};

  const start = async () => {
    strip.src = url;
    await strip.decode();
    // Taken apart beside the page and not in the middle of a scroll, where it
    // costs a tenth of a second.
    const sheet = await createImageBitmap(strip, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const film = left ? null : reel(canvas, sheet, words);
    sheet.close();
    if (!film) return;
    const at = () => (still ? 1 : gone(scene));
    const draw = (gone: number) => {
      const part = gone * (beats.length - 1);
      const step = Math.min(beats.length - 2, Math.floor(part));
      const [x, y, times] = near;
      film.show(beats[step]! + (beats[step + 1]! - beats[step]!) * (part - step), [x, y, 1 + (times - 1) * smooth(Math.max(0, part - beats.length + 2))]);
    };
    const show = () => draw(at());
    const resized = new ResizeObserver(() => {
      if (!canvas.clientWidth) return;
      film.layout();
      show();
    });
    const lost = () => {
      stop();
      onLive(false);
    };
    resized.observe(canvas);
    addEventListener("turned", show); // the theme, too
    canvas.addEventListener("webglcontextlost", lost);
    const unfollow = still
      ? () => {}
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
    onLive(true);
  };

  const soon = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      soon.disconnect();
      start().catch(() => {}); // the last picture stays
    },
    { rootMargin: "100%" }
  );
  soon.observe(scene);
  return () => {
    left = true;
    soon.disconnect();
    stop();
  };
}
