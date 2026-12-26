import { END, way, whenMoved } from "@/components/ui/moved.ts";

// There is one caret on a page. It blinks behind the last thing the reader came
// to, and comes down on the next one from above: from where it stood, or, where
// that is no longer over it, out at the foot of the window and in again at its
// head, in one fall. So it does on the way back up. In the page every stop has a
// caret of its own, and the one it is at is seen (Caret.tsx, home/caret.ts).
//
// That caret itself is what falls. So the page takes it along, whoever scrolls it
// and however fast: it never runs after its place, nor shakes against it. The
// whole fall is told to the browser as it begins and needs no script until it is
// over, so it is as smooth while the page is busy, at any number of pictures a
// second.

// A line, which is written where the caret comes down (home/caret.ts).
interface Written {
  unfinished: () => boolean;
  begin: () => void;
}
interface Stop {
  caret: HTMLElement;
  // What it stands behind, and how far up the window that is when it comes.
  at: HTMLElement;
  low: number;
  line?: Written;
}

const PULL = 9000; // how fast it gains speed, in pixels a second a second
const [LEAST, MOST] = [0.14, 0.4]; // seconds in the air
const ENTERS = 700; // how fast it is where it comes in at the head of the window, as if from further up
const PARTS = 12; // straight pieces in which its way is told
const CRUMB = 34; // milliseconds between two of the bits it leaves there
const SLACK = 0.05; // windows a stop has to go back down before it is left again
const COMES = 0.24; // windows a part still has to go when the caret sets out for it, to be there together
const TOGETHER = 60; // milliseconds in which the stops of a page come in, in any order

const stops: Stop[] = [];
let here: Stop | undefined;
let stop: (() => void) | undefined;
let soon = 0;
let kept = false; // by a line that is not finished
let sent: number | null = null; // where the page was sent to, as long as it is there
let flight: { goes: Animation[]; speed: () => number } | undefined;
const page = { at: 0, time: 0 }; // where it was, when it was last looked at

// The middle of its foot, where it stands however it is stretched, in the window
// and down the page.
const placeOf = (caret: Element) => {
  const { left, bottom, width, height } = caret.getBoundingClientRect();
  return { x: left + width / 2, y: bottom, down: bottom + scrollY, w: width, h: height };
};
type Place = ReturnType<typeof placeOf>;
// More than half of it is to be seen.
const inWindow = ({ y, h }: Place) => y > h / 2 && y < innerHeight + h / 2;

// What has come loose is over the page and no part of it: it makes that no wider
// (Caret.css), and once the window is turned it is nowhere.
const air = document.createElement("div");
air.className = "air";
air.ariaHidden = "true";
const clear = () => air.replaceChildren();
function loose(kind: string, w: number, h: number) {
  const caret = document.createElement("span");
  caret.className = `caret caret--${kind}`;
  Object.assign(caret.style, { width: `${w}px`, height: `${h}px` });
  return air.appendChild(caret);
}

function leave() {
  for (const one of flight?.goes ?? []) one.cancel();
  flight = undefined;
  here?.caret.removeAttribute("data-comes");
  here?.caret.removeAttribute("data-here");
}

const begin = () => {
  for (const { line } of stops) line?.begin();
};

// `was` and `to` are left out where they are not in the window. `first` is how
// fast it is already, and `up` how fast the page comes down over it.
function fall({ caret, at }: Stop, was: Place | null, to: Place | null, first: number, up: number) {
  if (!was) first += ENTERS;
  const over = was && to && was.y < to.y - to.h;
  const out = was && !over ? innerHeight + was.h - was.y : 0;
  const all = out + (to ? to.y - (over ? was.y : 0) : 0);
  const time = Math.min(MOST, Math.max(LEAST, (Math.sqrt(first ** 2 + 2 * PULL * all) - first) / PULL));
  // How much of its way is behind it at a part of the time, as with anything that falls.
  const even = Math.min(0.9, (first * time) / all);
  const gone = (part: number) => part * (even + (1 - even) * part);
  const speed = (part: number) => (all / time) * (even + 2 * (1 - even) * part);
  const told = (from: number, till: number, where: (part: number) => number[]) =>
    Array.from({ length: PARTS + 1 }, (_, i) => {
      const part = from + ((till - from) * i) / PARTS;
      const long = 1 + Math.min(0.9, speed(part) / 3400);
      const [x, y] = where(part);
      return `translate(${x}px, ${y}px) scale(${1 / Math.sqrt(long)}, ${long})`;
    });

  // By then it has left the window.
  const left = out && (Math.sqrt(even ** 2 + (4 * (1 - even) * out) / all) - even) / (2 * (1 - even));
  const lands = time * 1000;
  const waits = left * lands;
  if (was && out) {
    const falls = loose("falls", was.w, was.h);
    const transform = told(0, left, (part) => [was.x - was.w / 2, was.y - was.h + all * gone(part)]);
    falls.animate({ transform }, { duration: waits, fill: "forwards" }).onfinish = () => falls.remove();
  }
  // There is one, though the page may bring the next in the meantime.
  const hidden = caret.animate({ opacity: [0, 0] }, waits);
  if (!to) return;

  const high = all - out + up * left * time;
  const where = (part: number) => [over ? (was.x - to.x) * (1 - part) : 0, -high * (1 - (gone(part) - gone(left)) / (1 - gone(left)))];
  const comes = caret.animate({ transform: told(left, 1, where) }, { duration: lands - waits, delay: waits, fill: "backwards" });
  flight = {
    goes: [
      comes,
      hidden,
      // It comes down with its whole weight, and what it lands on gives a little.
      caret.animate({ scale: ["1.5 0.5", "0.86 1.16", "1"] }, { duration: 300, delay: lands, easing: "ease-out" }),
      at.animate({ translate: ["0", "0 0.45rem", "0"] }, { duration: 380, delay: lands, easing: "cubic-bezier(0.3, 1.6, 0.5, 1)" }),
    ],
    speed: () => speed(left + (1 - left) * (comes.effect!.getComputedTiming().progress ?? 0)),
  };
  caret.toggleAttribute("data-comes", true);
  comes.onfinish = () => {
    flight = undefined;
    caret.removeAttribute("data-comes");
    begin();
  };

  // What comes off it on the way.
  const size = to.w * 0.42;
  for (let now = waits + CRUMB; now < lands; now += CRUMB) {
    const part = now / lands;
    if (speed(part) < 400) continue;
    const bit = loose("crumb", size, size);
    const [x, y] = where(part) as [number, number];
    const from = (down: number) => `translate(${to.x + x + Math.sin(now) * to.w * 0.5 - size / 2}px, ${to.down + y - to.h / 2 + down}px)`;
    const goes = bit.animate({ transform: [from(0), from(speed(part) * 0.03)], opacity: [0.85, 0] }, { duration: 460, delay: now, easing: "ease-out" });
    goes.onfinish = () => bit.remove();
  }
}

function look() {
  const time = performance.now();
  const moved = scrollY - page.at;
  // A jump is no speed.
  const speed = way.far !== null || Math.abs(moved) > innerHeight / 4 ? 0 : (moved * 1000) / Math.max(4, time - page.time);
  Object.assign(page, { at: scrollY, time });

  // While the page leaves out what is between, it is looked at as it will be there.
  const far = way.far ?? 0;
  const atEnd = () => document.documentElement.scrollHeight - innerHeight - scrollY < END;
  if (way.on) sent = scrollY + far;
  else if (sent !== null && (Math.abs(scrollY - sent) > 2 || atEnd())) sent = null;
  const boxOf = ({ at }: Stop) => at.getBoundingClientRect();
  const reached = (one: Stop) => boxOf(one).top - far < innerHeight * (one.low + (one === here ? SLACK : 0));
  // Whoever was sent to a part is at the head of it, whatever else is in the
  // window, and what a page only goes by on the way there is no stop. Until
  // somebody scrolls, they are at the first.
  const by = way.on && way.far === null;
  const head = sent === null ? undefined : stops.find((one) => boxOf(one).top >= far && !(by && one.line));
  const next = scrollY + far <= 0 ? stops[0] : head && reached(head) ? head : way.on ? undefined : (stops.findLast(reached) ?? stops[0]);
  if (!next || next === here || Math.abs(far) > innerHeight * COMES) return;
  // It leaves no line half written where that would be seen.
  kept = !!here?.line?.unfinished() && stops.indexOf(next) > stops.indexOf(here) && boxOf(here).bottom > 0;
  if (kept) return;

  // The page itself may have come with it, at the first one.
  const from = here?.caret ?? document.querySelector(".caret[data-here]");
  const was = from && placeOf(from);
  const to = placeOf(next.caret);
  to.y -= far;
  return () => {
    const first = Math.max(0, speed, flight?.speed() ?? 0);
    leave();
    from?.removeAttribute("data-here");
    here = next;
    next.caret.toggleAttribute("data-here", true);
    const [left, comes] = [was && inWindow(was) ? was : null, inWindow(to) ? to : null];
    if (from !== next.caret && (left || comes)) fall(next, left, comes, first, Math.max(0, -speed));
    begin();
  };
}

export function travel(caret: HTMLElement, at: HTMLElement, low: number, line?: Written) {
  const mine = { caret, at, low, line };
  const after = stops.findIndex((other) => at.compareDocumentPosition(other.at) & Node.DOCUMENT_POSITION_FOLLOWING);
  stops.splice(after < 0 ? stops.length : after, 0, mine);
  // Once all of a page have said that they are there.
  clearTimeout(soon);
  soon = window.setTimeout(() => {
    stop?.();
    stop = whenMoved(look);
    document.body.append(air);
    addEventListener("resize", clear);
  }, TOGETHER);
  return {
    // Whether it has still to come here, is here, or has gone on: less than, as much as or more than nothing.
    passed: () => ("comes" in caret.dataset ? -1 : stops.indexOf(here!) - stops.indexOf(mine)),
    finished() {
      if (kept) requestAnimationFrame(() => look()?.());
    },
    leave() {
      stops.splice(stops.indexOf(mine), 1);
      if (here === mine) {
        leave();
        here = undefined;
      }
      if (stops.length) return;
      clearTimeout(soon);
      stop?.();
      stop = undefined;
      air.remove();
      removeEventListener("resize", clear);
    },
  };
}
