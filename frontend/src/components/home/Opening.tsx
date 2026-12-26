import { useEffect, useRef, useState } from "react";
import tall from "@/assets/hero/opening-tall.webm";
import wide from "@/assets/hero/opening-wide.webm";
import { FLIGHT, leaving } from "@/components/home/handover.ts";
import { useContent } from "@/useContent.ts";

const PATIENCE = 3000; // milliseconds a visitor waits for a film that does not come
const SLOW = 0.05; // seconds: a longer frame slows the film down
const LATE = 2; // seconds behind, on a slow computer, after which it is ended

// The page opens like a film: out of a storm of glass pages and characters
// comes a joke about the trade, set in the code that draws it (title.ts); it
// breaks up into a ring, and the ring falls into the portrait, which is then
// drawn from what the film was made of (tokenPortrait.ts). Who and what the page
// is about is in the heading below, so all of this is only a picture.
//
// It covers the page for about five seconds, and the page does not scroll until
// it is over (Hero.css); Escape ends it. Whether it plays at all is decided in
// public/opening.js. Without a graphics card it does not.
export default function Opening() {
  const { opening } = useContent().words;
  const cover = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const line = useRef<HTMLCanvasElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const player = film.current!;
    let ended = false;
    let frame = 0;

    const finish = (whole: boolean) => {
      ended = true;
      cancelAnimationFrame(frame);
      leaving.reach(whole);
      delete root.dataset.opening;
      history.scrollRestoration = "auto";
      setOver(true);
    };
    if (root.dataset.opening !== "on") return finish(false);
    root.dataset.opening = "playing";
    // Asked for only now: whoever does not see the film does not load it.
    player.src = innerWidth < innerHeight ? tall : wide;
    scrollTo({ top: 0, behavior: "instant" });
    try {
      sessionStorage.setItem("opened", "");
    } catch {
      // Then it plays again on the next page.
    }

    const quit = () => {
      if (ended) return;
      ended = true;
      leaving.reach(false);
      for (const part of [player, line.current!]) part.animate({ opacity: [1, 0] }, { duration: 200, fill: "forwards" });
      cover.current!.animate({ opacity: [1, 0] }, { duration: 300, fill: "forwards" }).finished.then(
        () => finish(false),
        () => {}
      );
    };

    const play = async () => {
      const fonts = document.fonts.load("800 40px 'Hanken Grotesk'");
      const [{ HOLD, LEAVES, title }] = await Promise.all([import("@/components/home/title.ts"), fonts]);
      const drawing = ended ? null : title(line.current!, opening);
      if (!drawing) return quit();
      clearTimeout(waiting);

      // Where the film is when the line has stood this long.
      const inFilm = (now: number) => (now < HOLD.from ? now : Math.max(HOLD.from, now - HOLD.for));
      const start = () => player.play().catch(() => {}); // the line does without it
      let held = false;
      let time = 0;
      let late = 0;
      let last = 0;
      let left = false;
      let ring = 0;
      let nest: [number, number, number, number] = [0, 0, 0, 0];

      // The ring fills the film's shorter side. It goes into the middle of the
      // photo and is gone as it gets there.
      const leave = () => {
        left = true;
        leaving.reach(true);
        const from = player.getBoundingClientRect();
        const photo = document.querySelector(".portrait img")!.getBoundingClientRect();
        const x = photo.left + photo.width / 2 - (from.left + from.width / 2);
        const y = photo.top + photo.height / 2 - (from.top + from.height / 2);
        const scale = (photo.width * 0.7) / Math.min(from.width, from.height);
        nest = [x, y, photo.width / 2, photo.height / 2];
        const timing = { duration: FLIGHT * 1000, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "forwards" } as const;
        cover.current!.animate({ opacity: [1, 0] }, { ...timing, easing: "ease-in" });
        document
          .querySelector(".hero__copy")
          ?.animate({ transform: ["translateY(2rem)", "none"] }, { duration: FLIGHT * 1300, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
        player.animate({ opacity: [1, 0] }, { ...timing, easing: "cubic-bezier(0.8, 0, 0.9, 0.6)" });
        player.animate({ transform: ["none", `translate(${x}px, ${y}px) scale(${scale})`] }, timing).finished.then(
          () => finish(true),
          () => {}
        );
      };

      const draw = (now: number) => {
        if (last) {
          const gone = (now - last) / 1000;
          time += Math.min(SLOW, gone);
          late += Math.max(0, gone - SLOW);
        }
        last = now;
        if (late > LATE && !left) return quit();
        // The line keeps time with the film, where there is one.
        const waits = time > HOLD.from && time < HOLD.from + HOLD.for;
        if (waits !== held) {
          held = waits;
          if (held) player.pause();
          else start();
        }
        const behind = player.currentTime - inFilm(time);
        if (!player.paused && !left && Math.abs(behind) < 0.5) time += behind * 0.1;
        if (time >= LEAVES && !left) leave();
        const { width, height } = player.getBoundingClientRect();
        if (!left) ring = Math.min(width, height) * 0.38;
        drawing.draw(time, ring, nest);
        frame = requestAnimationFrame(draw);
      };

      const run = () => {
        if (document.hidden) return player.pause();
        last = 0;
        if (Math.abs(player.currentTime - inFilm(time)) > 0.1) player.currentTime = inFilm(time);
        if (!held) start();
      };
      document.addEventListener("visibilitychange", run);
      stop.push(() => document.removeEventListener("visibilitychange", run));
      run();
      frame = requestAnimationFrame(draw);
    };

    const waiting = window.setTimeout(quit, PATIENCE);
    const stop = [() => clearTimeout(waiting)];
    const wideAtFirst = innerWidth;
    const turned = () => innerWidth !== wideAtFirst && quit();
    const escape = ({ key }: KeyboardEvent) => key === "Escape" && quit();
    addEventListener("resize", turned);
    addEventListener("keydown", escape);
    stop.push(
      () => removeEventListener("resize", turned),
      () => removeEventListener("keydown", escape)
    );
    play().catch(quit);
    return () => {
      cancelAnimationFrame(frame);
      for (const end of stop) end();
    };
  }, [opening]);

  if (over) return null;
  return (
    <div className="opening" aria-hidden="true">
      <div ref={cover} className="opening__cover" />
      <video ref={film} className="opening__film" tabIndex={-1} muted playsInline preload="auto" disablePictureInPicture disableRemotePlayback />
      <canvas ref={line} className="opening__line" />
    </div>
  );
}
