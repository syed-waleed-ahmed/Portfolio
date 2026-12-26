import { useEffect, useRef } from "react";
import { frame, LAYERS } from "@/components/home/scenes.ts";
import { useContent } from "@/useContent.ts";

// Under five seconds, so the motion needs no control to stop it.
const LENGTH = 4200;
const FRAMES = 110;

// A project's scene (scenes.ts), as three layers of text in three colours. The
// last frame is in the page itself; the scene plays once when it comes into
// view, and again when pointed at. It repeats what the text beside it says, so
// a screen reader passes over it.
export default function Plate({ slug }: { slug: string }) {
  const words = useContent().words.scenes;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const plate = root.current;
    if (!plate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let request = 0;
    let shown = FRAMES;
    let played = false;

    const show = (index: number) => {
      if (index === shown) return;
      shown = index;
      const drawn = frame(slug, index / FRAMES, words);
      LAYERS.forEach((layer, i) => {
        plate.children[i]!.textContent = drawn[layer];
      });
    };
    const play = () => {
      if (request) return;
      const start = performance.now();
      const step = (now: number) => {
        const index = Math.min(FRAMES, Math.max(0, Math.floor(((now - start) / LENGTH) * FRAMES)));
        show(index);
        request = index < FRAMES ? requestAnimationFrame(step) : 0;
      };
      request = requestAnimationFrame(step);
    };
    const finish = () => {
      cancelAnimationFrame(request);
      request = 0;
      played = true;
      show(FRAMES);
    };

    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (played) return;
        if (entry!.intersectionRatio >= 0.5) {
          played = true;
          play();
        } else if (!entry!.isIntersecting) show(0);
      },
      { threshold: [0, 0.5] }
    );
    watcher.observe(plate);
    plate.addEventListener("pointerenter", play);
    addEventListener("beforeprint", finish);
    return () => {
      cancelAnimationFrame(request);
      watcher.disconnect();
      plate.removeEventListener("pointerenter", play);
      removeEventListener("beforeprint", finish);
    };
  }, [slug, words]);

  const last = frame(slug, 1, words);
  return (
    <div className="plate" ref={root} aria-hidden="true">
      {LAYERS.map((layer) => (
        <pre key={layer} className={`plate__${layer}`}>
          {last[layer]}
        </pre>
      ))}
    </div>
  );
}
