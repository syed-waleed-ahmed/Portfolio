import { useState, type MouseEvent, type ReactNode } from "react";
import { useContent } from "@/useContent.ts";

// Every project picture in src/assets/projects, by file name, as the
// fingerprinted URL Vite gives it.
const pictures = import.meta.glob<string>("../../assets/projects/*.{avif,webp}", { eager: true, query: "?url", import: "default" });

const url = (image: string, width: number, format: "avif" | "webp") => pictures[`../../assets/projects/${image}-${width}.${format}`];

// Every picture comes in these widths. The widest is twice the widest slot,
// so a picture is never stretched on a screen with two device pixels to one.
const WIDTHS = [480, 960, 1440, 1920];

export function Screenshot({ image, alt }: { image: string; alt: string }) {
  const srcSet = (format: "avif" | "webp") => WIDTHS.map((width) => `${url(image, width, format)} ${width}w`).join(", ");
  // A figure takes the whole article column: the page less its gutters on a
  // phone, less the contents list beside it from 64rem, and 60.5rem at most.
  // A size that is too small here makes the browser pick a file it must stretch.
  const sizes = "(min-width: 86rem) 60.5rem, (min-width: 64rem) calc(100vw - 23.5rem), calc(100vw - 2.5rem)";
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet("avif")} sizes={sizes} />
      <img className="screenshot" src={url(image, 960, "webp")} srcSet={srcSet("webp")} sizes={sizes} alt={alt} width={960} height={480} loading="lazy" decoding="async" />
    </picture>
  );
}

// Each demo's recording, and its poster: the still shown until it is played.
const recordings = import.meta.glob<string>("../../assets/demos/*.{webm,webp}", { eager: true, query: "?url", import: "default" });

const takeFocus = (video: HTMLVideoElement | null) => video?.focus();

// A silent screen recording; the figure's caption says in words what it shows.
// Until it is asked for the page holds only its poster, as a link to the file:
// preload="none" is a hint, and WebKit fetched the whole recording in spite of
// it. The projects' READMEs link here as #demo.
export function Demo({ name, label }: { name: string; label: string }) {
  const { play: playLabel } = useContent().words.study;
  const [playing, setPlaying] = useState(false);
  const recording = recordings[`../../assets/demos/${name}.webm`];

  // The video takes the link's place and its focus, so the next key press is
  // for the player.
  if (playing) return <video id="demo" ref={takeFocus} className="screenshot" src={recording} controls autoPlay muted playsInline width={1920} height={1080} aria-label={label} />;

  const play = (event: MouseEvent) => {
    // With a modifier key the file opens in a tab of its own, as any link does.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setPlaying(true);
  };
  return (
    <a id="demo" className="demo" href={recording} onClick={play}>
      <img className="screenshot" src={recordings[`../../assets/demos/${name}.webp`]} alt={label} width={1920} height={1080} loading="lazy" decoding="async" />
      <span className="button">
        {/* Drawn here because the icon set's chunk is one the home page loads too. */}
        <svg className="icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 1.5v13L14 8z" />
        </svg>
        {playLabel}
      </span>
    </a>
  );
}

export default function Figure({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="figure">
      {children}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
