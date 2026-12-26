// How a link of the dock takes the page along. A part that is near is gone to. One
// that is far is not driven to past everything between, which would be a blur and
// a wait: what is in the window gives way, the page leaves out the rest while
// nothing is to be seen, and the part comes in from the side it lies on. It is one
// movement, on its way from the moment of the press. Another press while it is
// goes on from there, as fast as the page is by then; whatever else the visitor
// does ends it.

import { way } from "@/components/ui/moved.ts";

const NEAR = 1.4; // windows that are simply gone along
const GIVES = 120; // milliseconds for what is in the window to give way
const FAST = 4.2; // windows a second the page is at by then
const COMES = 0.9; // windows from where the part comes in to its place: before that is a scene, which would stand still
const SHOWS = 240; // milliseconds until it is all there
const SPRING = 11; // how hard it is drawn to its place
const START = 0.25; // how much of the way it counts for what gives way
const LEAST = 1 / 20; // of a second. A picture that takes longer is waited for, and not made up for
const AIR = 24; // pixels at the head of a window that are empty where a part begins
const BLOCKS = "main > :not(.case), .case > *, .site-footer";

const topOf = (block: HTMLElement) => block.getBoundingClientRect().top + scrollY;
// What a page is made of, and what of it a window shows. A scene reaches into what
// follows it with nothing but the room it kept for the dock.
const blocks = () => {
  const all = [...document.querySelectorAll<HTMLElement>(BLOCKS)];
  return all.map((block, i) => ({ block, top: topOf(block), bottom: all[i + 1] ? topOf(all[i + 1]!) : Infinity }));
};
const seen =
  (from: number) =>
  ({ top, bottom }: { top: number; bottom: number }) =>
    bottom > from + AIR && top < from + innerHeight;

export function glider() {
  const root = document.documentElement;
  let target: HTMLElement | null = null; // null is the top of the page
  let at = 0;
  let speed = 0; // pixels a second
  let gives = 0; // milliseconds that are left of it
  let frame = 0;
  let last = 0;
  const fades = new Map<HTMLElement, Animation>();
  const away = new Set<HTMLElement>(); // what is left out on the way

  const place = () => {
    const top = target ? topOf(target) - parseFloat(getComputedStyle(root).scrollPaddingTop) : 0;
    return Math.max(0, Math.min(root.scrollHeight - innerHeight, top));
  };
  const fade = (block: HTMLElement, to: number, duration: number) => {
    const from = away.has(block) ? 0 : Number(getComputedStyle(block).opacity);
    fades.get(block)?.cancel();
    fades.delete(block);
    if (from === to && to === 1) return;
    fades.set(block, block.animate({ opacity: [from, to] }, { duration, easing: "ease-out", fill: "forwards" }));
  };
  const bare = () => {
    for (const one of fades.values()) one.cancel();
    for (const block of away) block.style.opacity = "";
    fades.clear();
    away.clear();
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = speed = gives = 0;
    bare();
    [way.on, way.far] = [false, null];
    dispatchEvent(new Event("scroll")); // for all that goes by the page (ui/moved.ts)
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) removeEventListener(event, other, true);
  };
  // The dock itself is where the next press comes from.
  const other = ({ type, target }: Event) => {
    if (type === "wheel" || type === "keydown" || !(target instanceof Element && target.closest(".dock"))) stop();
  };

  // Only what is in the window at the end is seen to come.
  const comes = (from: number) => {
    const to = place();
    const all = blocks();
    bare();
    at = to + Math.sign(from - to) * innerHeight * COMES;
    for (const one of all) {
      const { block } = one;
      if (seen(to)(one)) fades.set(block, block.animate({ opacity: [0, 1] }, { duration: SHOWS, easing: "ease-out" }));
      else if (seen(at)(one) || seen((at + to) / 2)(one)) {
        block.style.opacity = "0"; // which nothing in it inherits, so nothing in it is looked at
        away.add(block);
      }
    }
  };

  const draw = (now: number) => {
    const passed = Math.min(LEAST, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    const to = place();
    if (gives > 0) {
      const full = Math.sign(to - at) * innerHeight * FAST;
      const part = Math.min(1, (passed * 1000) / gives);
      const next = speed + (full - speed) * part;
      at += ((speed + next) / 2) * passed;
      speed = next;
      gives -= passed * 1000;
      if (gives <= 0) comes(at);
      way.part = START * (1 - Math.max(0, gives) / GIVES);
    } else {
      // A spring that comes to rest without swinging past.
      const [far, e] = [at - to, Math.exp(-SPRING * passed)];
      const push = speed + SPRING * far;
      at = to + (far + push * passed) * e;
      speed = (speed - SPRING * push * passed) * e;
      way.part = Math.max(way.part, 1 - (Math.abs(at - to) / (innerHeight * COMES)) * (1 - START));
      if (Math.abs(at - to) < 0.5 && Math.abs(speed) < 20) {
        scrollTo({ top: to, behavior: "instant" });
        return stop();
      }
    }
    if (way.far !== null) way.far = to - at;
    scrollTo({ top: at, behavior: "instant" });
    frame = requestAnimationFrame(draw);
  };

  return {
    stop,

    // At once, for the keyboard and with reduced motion.
    put(to: HTMLElement | null) {
      stop();
      target = to;
      scrollTo({ top: place(), behavior: "instant" });
    },

    go(to: HTMLElement | null) {
      if (frame && to === target) return;
      target = to;
      way.on = true;
      if (!frame) {
        at = scrollY;
        last = 0;
        for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(event, other, { capture: true, passive: true });
        frame = requestAnimationFrame(draw);
      }
      if (gives > 0) return; // it gives way already, and comes out elsewhere
      const far = place() - at;
      if (Math.abs(far) > innerHeight * NEAR) {
        gives = GIVES;
        [way.far, way.part] = [far, 0];
        // With what comes into the window meanwhile.
        const next = at + Math.sign(far) * innerHeight * 0.4;
        for (const one of blocks()) if (!away.has(one.block) && (seen(at)(one) || seen(next)(one))) fade(one.block, 0, GIVES);
        return;
      }
      for (const block of [...away]) {
        fade(block, 1, SHOWS);
        block.style.opacity = "";
        away.delete(block);
      }
    },
  };
}
