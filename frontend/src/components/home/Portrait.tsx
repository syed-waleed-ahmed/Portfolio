import { useEffect, useRef, useState } from "react";
import { afterOpening } from "@/components/home/handover.ts";
import type { Topic } from "@/components/home/tokenText.ts";
import { PORTRAIT } from "@/content/portrait.ts";
import { later, lessMotion } from "@/later.ts";
import { useContent } from "@/useContent.ts";

interface Props {
  // The part of the claim the visitor points at.
  pointed: Topic;
  onTour: (topic: Topic) => void;
}

// The photo, and over it the same portrait set in words (tokenPortrait.ts),
// which the code behind the page is read into (components/layout/flow.ts). The
// photo is all there is without JavaScript, without WebGL and on paper.
// The opening ends within five seconds, so it needs no pause control
// (WCAG 2.2.2), and a visitor who asked for less motion gets its last frame.
export default function Portrait({ pointed, onTour }: Props) {
  const words = useContent().words.hero;
  const photo = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ light: (topic: Topic) => void } | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let stop = () => {};
    const start = () =>
      later(async () => {
        const image = photo.current!;
        // Loaded while the film plays, so the portrait starts when it leaves.
        const [{ tokenPortrait }, , fromFilm] = await Promise.all([import("@/components/home/tokenPortrait.ts"), image.decode(), afterOpening()]);
        return () => {
          const drawn = tokenPortrait(canvas.current!, image, { onLive: setLive, onTour, animate: !lessMotion(), fromFilm });
          drawing.current = drawn;
          return drawn?.stop;
        };
      });
    // On a phone the portrait can be below the first screen; it waits there.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        stop = start();
      },
      { threshold: 0.3 }
    );
    observer.observe(photo.current!);
    return () => {
      observer.disconnect();
      stop();
    };
  }, [onTour]);

  useEffect(() => drawing.current?.light(pointed), [pointed]);

  return (
    <figure className="portrait" data-live={live || undefined}>
      <picture>
        <source type="image/avif" srcSet={PORTRAIT.avif} sizes={PORTRAIT.sizes} />
        <img
          ref={photo}
          src={PORTRAIT.cutout}
          srcSet={PORTRAIT.webp}
          sizes={PORTRAIT.sizes}
          alt={words.portrait}
          width={PORTRAIT.width}
          height={PORTRAIT.height}
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <canvas ref={canvas} aria-hidden="true" />
      <figcaption>{words.caption}</figcaption>
    </figure>
  );
}
