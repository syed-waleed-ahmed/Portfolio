import { useEffect, useRef, useState } from "react";
import type { Cut } from "@/components/ui/play.ts";
import { later } from "@/later.ts";

const pictures = import.meta.glob<string>("../../assets/films/*.webp", { eager: true, query: "?url&no-inline", import: "default" });
const at = (name: string) => pictures[`../../assets/films/${name}.webp`]!;

interface Props {
  name: string;
  // What it is written in: words about what it shows.
  words: string;
  cut: Cut;
  // Twice as wide as it is high, and not 4:3.
  wide?: boolean;
}

// A film that the scroll of its scene (Stage.tsx) plays, drawn in letters
// (reel.ts). It acts out the steps beside it, so a screen reader passes over
// it. Where it cannot be drawn its last picture stands there.
export default function Film({ name, words, cut, wide }: Props) {
  const picture = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(
    () =>
      later(async () => {
        const { play } = await import("@/components/ui/play.ts");
        return () => play(picture.current!, at(name), words, cut, setLive);
      }),
    [name, words, cut]
  );

  return (
    <div className={wide ? "film film--wide" : "film"} data-live={live || undefined} aria-hidden="true">
      <img src={at(`${name}-still`)} alt="" width="640" height={wide ? 320 : 480} loading="lazy" decoding="async" />
      <canvas ref={picture} />
    </div>
  );
}
