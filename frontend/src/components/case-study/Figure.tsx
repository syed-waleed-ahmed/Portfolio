import type { ReactNode } from "react";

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

// A silent screen recording. Nothing of it but the poster loads until the
// visitor presses play, and the figure's caption says in words what it shows.
// The projects' READMEs link to it as #demo.
export function Demo({ name, label }: { name: string; label: string }) {
  const recording = recordings[`../../assets/demos/${name}.webm`];
  return (
    <video id="demo" className="screenshot" controls playsInline preload="none" width={1920} height={1080} poster={recordings[`../../assets/demos/${name}.webp`]} aria-label={label}>
      <source src={recording} type="video/webm" />
      <a href={recording}>Download the recording</a>
    </video>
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
