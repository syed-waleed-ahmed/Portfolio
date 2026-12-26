import { useEffect, useRef } from "react";
import { afterOpening } from "@/components/home/handover.ts";
import { later, lessMotion } from "@/later.ts";

// The page's ground: code that types itself out as the page opens, and after
// that only while the visitor moves (flow.ts). Without JavaScript or a graphics
// card the ground is the page's plain colour.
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

  return <canvas ref={canvas} className="flow" aria-hidden="true" />;
}
