import { useState, type MouseEvent, type ReactNode } from "react";
import { useContent } from "@/useContent.ts";

// Each demo's film in both languages (<slug>.webm, <slug>.it.webm), and its
// poster: the still shown until it is played.
const recordings = import.meta.glob<string>("../../assets/demos/*.{webm,webp}", { eager: true, query: "?url", import: "default" });

const takeFocus = (video: HTMLVideoElement | null) => video?.focus();

// A silent film of the project in use, in the page's language; the figure's
// caption and the steps under it say in words what it shows. Until it is asked
// for the page holds only its poster, as a link to the file: preload="none" is a
// hint, and WebKit fetched the whole recording in spite of it.
export function Demo({ name, label }: { name: string; label: string }) {
  const { locale, words } = useContent();
  const [playing, setPlaying] = useState(false);
  const file = `../../assets/demos/${name}${locale === "it" ? ".it" : ""}`;
  const recording = recordings[`${file}.webm`];

  // The video takes the link's place and its focus, so the next key press is
  // for the player.
  if (playing)
    return <video ref={takeFocus} className="screenshot" src={recording} controls autoPlay muted playsInline width={1920} height={1080} aria-label={label} />;

  const play = (event: MouseEvent) => {
    // With a modifier key the file opens in a tab of its own, as any link does.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setPlaying(true);
  };
  return (
    <a className="demo" href={recording} onClick={play}>
      <img className="screenshot" src={recordings[`${file}.webp`]} alt={label} width={1920} height={1080} loading="lazy" decoding="async" />
      <span className="button">
        {/* Drawn here because the icon set's chunk is one the home page loads too. */}
        <svg className="icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M3 1.5v13L14 8z" />
        </svg>
        {words.study.play}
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
