import { whenMoved } from "@/components/ui/moved.ts";

// There is one caret on a page. It blinks behind the last thing the reader came
// to, and comes down on the next one from above: from where it stood, or, where
// that is no longer over it, from the top of the window. So it does on the way
// back up: it drops out at the bottom and comes in again at the top. In the page
// every stop has a caret of its own, and the one it is at is seen (Caret.tsx,
// home/caret.ts); on its way it is a thing of its own.
//
// A fall is over in a moment that is settled as it begins, and ends at the stop
// wherever the page has taken that by then. So it never runs after a page that
// goes by fast.

interface Stop {
  caret: HTMLElement;
  // What it stands behind, and how far up the window that is when it comes.
  at: HTMLElement;
  low: number;
}

const PULL = 9000; // how fast it gains speed, in pixels a second a second
const [LEAST, MOST] = [0.14, 0.4]; // seconds in the air
const CRUMB = 30; // milliseconds between two of the bits it leaves there
const TOGETHER = 60; // milliseconds in which the stops of a page come in, in any order

const stops: Stop[] = [];
let here: Stop | undefined;
let stop: (() => void) | undefined;
let soon = 0;

let flying: HTMLElement | undefined;
let frame = 0;
let last = 0;
let left = 0; // seconds until it lands
let crumb = 0;
const now = { x: 0, y: 0, w: 0, h: 0, v: 0 };
const page = { at: 0, time: 0 }; // where it was, when it was last looked at

const middle = ({ left, top, width, height }: DOMRect) => ({ x: left + width / 2, y: top + height / 2, w: width, h: height });
const inWindow = ({ y, h }: { y: number; h: number }) => y > -h && y < innerHeight + h;

function inTheAir(kind: string) {
  const caret = document.createElement("span");
  caret.className = `caret caret--${kind}`;
  caret.ariaHidden = "true";
  document.body.append(caret);
  return caret;
}

function rest() {
  cancelAnimationFrame(frame);
  flying?.remove();
  flying = undefined;
  here?.caret.toggleAttribute("data-here", true);
}

// It comes down with its whole weight, and what it lands on gives a little.
function land() {
  rest();
  here!.caret.animate({ scale: ["1.5 0.5", "0.86 1.16", "1"], transformOrigin: ["50% 100%", "50% 100%", "50% 100%"] }, { duration: 300, easing: "ease-out" });
  here!.at.animate({ translate: ["0", "0 0.45rem", "0"] }, { duration: 380, easing: "cubic-bezier(0.3, 1.6, 0.5, 1)" });
}

function shed() {
  const bit = inTheAir("crumb");
  const size = now.w * 0.42;
  bit.style.width = bit.style.height = `${size}px`;
  const at = (y: number) => `translate(${now.x - size / 2 + Math.sin(crumb) * now.w * 0.5}px, ${now.y - size / 2 + y}px)`;
  bit.animate({ transform: [at(0), at(now.v * 0.03)], opacity: [0.85, 0] }, { duration: 460, easing: "ease-out" }).onfinish = () => bit.remove();
}

// Out of the window, where it goes to a stop above the one it is at.
function dropOut() {
  const caret = inTheAir("falls");
  const { x, y, w, h } = now;
  const [from, to] = [y, innerHeight + h].map((at) => `translate(${x - w / 2}px, ${at - h / 2}px)`) as [string, string];
  Object.assign(caret.style, { width: `${w}px`, height: `${h}px` });
  const fall = caret.animate(
    { transform: [from, to] },
    { duration: 1000 * Math.sqrt((2 * (innerHeight + h - y)) / PULL), easing: "cubic-bezier(0.4, 0, 0.9, 0.6)", fill: "both" }
  );
  fall.onfinish = () => caret.remove();
}

function draw(time: number) {
  // A frame that was waiting may be older than the clock the fall began by.
  const passed = Math.max(0, Math.min(left, last ? (time - last) / 1000 : 1 / 60));
  last = time;
  const to = middle(here!.caret.getBoundingClientRect());
  if (!inWindow(to)) return rest();
  if (left - passed < 0.004) return land();

  // As much faster or slower as brings it there in the time that is left.
  const pull = (2 * (to.y - now.y - now.v * left)) / left ** 2;
  now.y += now.v * passed + (pull * passed ** 2) / 2;
  now.v += pull * passed;
  const part = passed / left;
  now.x += (to.x - now.x) * part;
  now.w += (to.w - now.w) * part;
  now.h += (to.h - now.h) * part;
  left -= passed;
  if (time - crumb > CRUMB && now.v > 400) {
    crumb = time;
    shed();
  }

  const long = 1 + Math.min(0.9, Math.abs(now.v) / 3400);
  const { style } = flying!;
  style.width = `${now.w}px`;
  style.height = `${now.h}px`;
  style.transform = `translate(${now.x - now.w / 2}px, ${now.y - now.h / 2}px) scale(${1 / Math.sqrt(long)}, ${long})`;
  frame = requestAnimationFrame(draw);
}

function look() {
  const time = performance.now();
  const speed = (scrollY - page.at) / Math.max(16, time - page.time);
  Object.assign(page, { at: scrollY, time });
  // Until somebody scrolls, they are at the first.
  const next = (scrollY > 0 && stops.findLast(({ at, low }) => at.getBoundingClientRect().top < innerHeight * low)) || stops[0];
  return next && next !== here ? () => go(next, speed) : undefined;
}

function go(next: Stop, speed: number) {
  // The page itself may have come with it, at the first one.
  const from = here?.caret ?? document.querySelector<HTMLElement>(".caret[data-here]");
  here = next;
  if (from === next.caret) return;

  const to = middle(next.caret.getBoundingClientRect());
  if (!flying) Object.assign(now, from ? middle(from.getBoundingClientRect()) : { ...to, y: -to.h }, { v: 0 });
  from?.removeAttribute("data-here");
  // It comes into the window with its title.
  if (!inWindow(to)) {
    if (inWindow(now)) dropOut();
    return rest();
  }
  if (now.y > to.y - to.h) {
    if (inWindow(now)) dropOut();
    Object.assign(now, to, { y: -to.h, v: 0 });
  }
  now.y = Math.max(-to.h, now.y);
  // The page brings the stop nearer, or takes it away, while it falls.
  const falls = now.v + speed * 1000;
  left = Math.min(MOST, Math.max(LEAST, (Math.sqrt(falls ** 2 + 2 * PULL * (to.y - now.y)) - falls) / PULL));
  if (flying) return;
  flying = inTheAir("falls");
  last = 0;
  draw(performance.now());
}

export function travel(caret: HTMLElement, at: HTMLElement, low: number) {
  const mine = { caret, at, low };
  const after = stops.findIndex((other) => at.compareDocumentPosition(other.at) & Node.DOCUMENT_POSITION_FOLLOWING);
  stops.splice(after < 0 ? stops.length : after, 0, mine);
  // Once all of a page have said that they are there.
  clearTimeout(soon);
  soon = window.setTimeout(() => {
    stop?.();
    stop = whenMoved(look);
  }, TOGETHER);
  return () => {
    stops.splice(stops.indexOf(mine), 1);
    if (here === mine) {
      rest();
      here = undefined;
    }
    if (stops.length) return;
    clearTimeout(soon);
    stop?.();
    stop = undefined;
  };
}
