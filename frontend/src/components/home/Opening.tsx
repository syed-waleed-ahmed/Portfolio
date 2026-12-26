import { useEffect, useRef, useState } from "react";
import { leaving } from "@/components/home/handover.ts";
import { useContent } from "@/useContent.ts";

const PATIENCE = 3000; // milliseconds a visitor waits for a script that does not come
const SLOW = 0.05; // seconds: a longer frame slows the film down
const LATE = 2; // seconds behind, on a slow computer, after which it is ended

// The cup, as code would draw it. The waves are where the coffee goes.
const CUP = [
  "    )    (    )      ",
  "   (      )  (       ",
  "|~~~~~~~~~~~~~~~~|--.",
  "|~~~~~~~~~~~~~~~~|  |",
  "|~~~~~~~~~~~~~~~~|  |",
  "|~~~~~~~~~~~~~~~~|--'",
  " \\~~~~~~~~~~~~~~/    ",
  "  `------------'     ",
];

// The page opens with the caret alone. It falls onto an empty window, writes
// where all of this works, while the coffee is poured, wipes the line away and
// opens into the page (brew.ts), where the portrait is just being drawn
// (tokenPortrait.ts). Who and what the page is about is in the heading below, so
// all of this is only a picture.
//
// It covers the page for less than five seconds, and the page does not scroll
// until it is over (Opening.css); Escape ends it. Whether it plays at all is
// decided in public/opening.js.
export default function Opening() {
  const { says, coffee } = useContent().words.opening;
  const root = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const page = document.documentElement;
    const stop: (() => void)[] = [];
    let ended = false;
    let frame = 0;

    const finish = (whole: boolean) => {
      ended = true;
      cancelAnimationFrame(frame);
      for (const end of stop) end();
      leaving.reach(whole);
      delete page.dataset.opening;
      history.scrollRestoration = "auto";
      setOver(true);
    };
    if (page.dataset.opening !== "on") return finish(false);
    page.dataset.opening = "playing";
    scrollTo({ top: 0, behavior: "instant" });
    try {
      sessionStorage.setItem("opened", "");
    } catch {
      // Then it plays again on the next page.
    }

    const quit = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      leaving.reach(false);
      root.current!.animate({ opacity: [1, 0] }, { duration: 250, fill: "forwards" }).finished.then(
        () => finish(false),
        () => {}
      );
    };

    const play = async () => {
      const fonts = document.fonts.load("700 40px 'Hanken Grotesk'");
      // Asked for only now: whoever does not see the film does not load it.
      const [{ brew }] = await Promise.all([import("@/components/home/brew.ts"), fonts]);
      if (ended) return;
      clearTimeout(waiting);
      const film = brew(root.current!);

      let time = film.fallen();
      let late = 0;
      let last = 0;
      let ready = false;
      let left = false;

      const draw = (now: number) => {
        if (last) {
          const gone = (now - last) / 1000;
          time += Math.min(SLOW, gone);
          late += Math.max(0, gone - SLOW);
        }
        last = now;
        if (late > LATE && !left) return quit();
        // The portrait and the ground take a moment to get ready, so they do it
        // while the caret stands there with nothing to say.
        if (time >= film.bare && !ready) {
          ready = true;
          leaving.reach(true);
        }
        if (time >= film.over) return finish(true);
        if (time < film.opens) film.show(time);
        else if (!left) {
          left = true;
          film.open();
        }
        frame = requestAnimationFrame(draw);
      };

      // It waits while nobody looks.
      const seen = () => (last = 0);
      document.addEventListener("visibilitychange", seen);
      stop.push(() => document.removeEventListener("visibilitychange", seen));
      frame = requestAnimationFrame(draw);
    };

    const waiting = window.setTimeout(quit, PATIENCE);
    const wideAtFirst = innerWidth;
    const turned = () => innerWidth !== wideAtFirst && quit();
    const escape = ({ key }: KeyboardEvent) => key === "Escape" && quit();
    addEventListener("resize", turned);
    addEventListener("keydown", escape);
    stop.push(
      () => clearTimeout(waiting),
      () => removeEventListener("resize", turned),
      () => removeEventListener("keydown", escape)
    );
    play().catch(quit);
    return () => {
      cancelAnimationFrame(frame);
      for (const end of stop) end();
    };
  }, []);

  if (over) return null;
  return (
    <div ref={root} className="opening" aria-hidden="true">
      <div className="opening__glow" />
      <div className="opening__half" />
      <div className="opening__half" />
      <div className="opening__set">
        <pre className="opening__cup">
          <span className="opening__pour">{coffee.repeat(24)}</span>
          {CUP.map((row, i) => {
            const [before, waves, after] = row.split(/(~+)/);
            return (
              <span key={i}>
                {before}
                {waves && <b>{coffee.repeat(4).slice((i * 3) % coffee.length, ((i * 3) % coffee.length) + waves.length)}</b>}
                {after}
              </span>
            );
          })}
        </pre>
        <p className="opening__words">
          <span className="opening__caret" />
          {says.map((line) => (
            <span key={line}>
              {[...line].map((letter, i) => (
                <i key={i}>{letter}</i>
              ))}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
