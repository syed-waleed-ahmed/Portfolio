import { clamp } from "@/components/ui/ease.ts";
import { whenMoved } from "@/components/ui/moved.ts";

// How far a scene (Stage.tsx) has gone, from 0 to 1. Pinned, it goes with the
// scroll; in a low window, with its own place.
export function gone(root: HTMLElement) {
  const high = innerHeight;
  const { top, height } = root.getBoundingClientRect();
  const { top: scene } = root.querySelector(".stage__scene")!.getBoundingClientRect();
  const pinned = !("loose" in root.dataset) && height > high * 1.4;
  return clamp(pinned ? (high * 0.3 - top) / (height - high * 0.82) : (high * 0.85 - scene) / (high * 0.75));
}

// Tells it to the scene's style sheet, which draws the rest. Scrolling back
// takes it back. A scene that does not fit over the dock, for its words are long
// or set large, gives up its air first, and if that is not enough it is not
// pinned: the end of it would never be seen.
export function follow(root: HTMLElement) {
  const scene = root.querySelector<HTMLElement>(".stage__scene")!;
  // Where its last thing ends as laid out: what the scene moves does not count.
  const end = () => Math.max(...[...scene.children].map((part) => (part instanceof HTMLElement ? part.offsetTop + part.offsetHeight : 0))) - scene.offsetTop;
  const fits = () => end() <= scene.clientHeight + 1;
  const measured = () => `${innerWidth} ${innerHeight} ${scene.clientHeight} ${end()}`;
  let seen = "";
  let went = "";
  const fit = () => {
    if (measured() === seen) return;
    root.removeAttribute("data-loose");
    root.removeAttribute("data-tight");
    if (!fits()) {
      root.setAttribute("data-tight", "");
      if (!fits()) {
        root.removeAttribute("data-tight");
        root.setAttribute("data-loose", "");
      }
    }
    seen = measured();
  };
  fit();
  const stop = whenMoved(() => {
    const go = gone(root).toFixed(4);
    if (go === went) return;
    return () => root.style.setProperty("--go", (went = go));
  });
  const resized = new ResizeObserver(fit);
  for (const part of [root, scene, ...scene.children]) resized.observe(part);
  return () => {
    stop();
    resized.disconnect();
    root.removeAttribute("style");
    root.removeAttribute("data-loose");
    root.removeAttribute("data-tight");
  };
}
