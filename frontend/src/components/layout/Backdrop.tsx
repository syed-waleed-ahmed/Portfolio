import { useEffect, useRef } from "react";
import { afterOpening } from "@/components/home/handover.ts";
import { byFinger, later, lessMotion } from "@/later.ts";

// What is behind the page and what moves it: the visitor's pointer in the
// colours of the theme (pointer.ts), the pace at which their wheel takes the page
// along (pace.ts), and the page's ground, which is code that types itself out as
// the page opens, and after that only while the visitor moves (flow.ts). Without
// JavaScript or a graphics card the ground is the page's plain colour.
export default function Backdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(
    () =>
      later(async () => {
        const [{ flow }] = await Promise.all([import("@/components/layout/flow.ts"), afterOpening()]);
        return () => flow(canvas.current!, !lessMotion());
      }),
    []
  );
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    return later(async () => (await import("@/components/layout/pointer.ts")).pointer);
  }, []);

  useEffect(() => {
    if (lessMotion() || byFinger()) return;
    return later(async () => (await import("@/components/layout/pace.ts")).pace);
  }, []);

  return <canvas ref={canvas} className="flow" aria-hidden="true" />;
}
