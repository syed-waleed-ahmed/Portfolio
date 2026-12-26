import { whenMoved } from "@/components/ui/moved.ts";
import { clamp } from "@/components/ui/ease.ts";

// While the page is read the dock makes itself small, as the bar of a phone's own
// apps does. Where there is room for names they fold away and leave their icons;
// where there are only icons, all go but the one of the part being read. It is
// whole again at the top of the page and for the keyboard, and besides:
//
// - Under a finger, as soon as the page is taken back up, or the bar is touched.
//   What is pressed there keeps it open until the finger is on the page again.
// - Under a pointer, as soon as that rests on one: then the bar grows round that
//   one, which stays where it is. A pointer on its way across to the panes beside
//   the bar would see them run from it, so until it rests nothing moves, and on
//   them nothing does.

const TOP = 0.12; // windows down the page, where it becomes small
const DOWN = 12; // pixels a finger takes the page down before it does
const UP = 28; // and up, before it is whole again
const SPRING = 520; // how hard everything is drawn to where it should be
const DAMPING = 36;
const HOME = 11; // how much of the way back to its place the bar goes in a second
const RESTS = 60; // milliseconds without a move
const STILL = 3; // pixels that are no move
const CLEAR = 8; // pixels the bar keeps from the sides of the window

const spring = (at = 0) => ({ at, speed: 0 });

// All the panes together stand in the middle of the window, however many there
// are: the way back to the top and the way into a project come beside the bar and
// go again. `told` hears how far they reach out of it on either side.
export function sides(dock: HTMLElement, told: (left: number, right: number) => void) {
  const panes = [...dock.querySelectorAll<HTMLElement>(".dock__up, .dock__on")];
  const look = () => {
    let [left, right] = [0, 0];
    for (const pane of panes) {
      if (!pane.matches("[data-away], [data-on]") || getComputedStyle(pane).visibility === "hidden") continue;
      left = Math.max(left, -pane.offsetLeft);
      right = Math.max(right, pane.offsetLeft + pane.offsetWidth - dock.offsetWidth);
    }
    told(left, right);
  };
  const changed = new MutationObserver(look);
  for (const part of [dock, ...panes]) changed.observe(part, { attributeFilter: ["data-away", "data-on", "data-small"] });
  const resized = new ResizeObserver(look); // each project has a name of its own length
  for (const pane of panes) resized.observe(pane);
  addEventListener("resize", look);
  look();
  return () => {
    changed.disconnect();
    resized.disconnect();
    removeEventListener("resize", look);
  };
}

export function fold(dock: HTMLElement) {
  const bar = dock.querySelector<HTMLElement>(".dock__bar")!;
  const links = [...bar.querySelectorAll("a")];
  const named = matchMedia("(min-width: 48rem) and (min-height: 30.01rem)");
  const points = matchMedia("(hover: hover) and (pointer: fine)"); // some phones say that a finger hovers
  const open = spring(1);
  const own = links.map(() => spring()); // the one being read, which stays
  let aside = 0; // pixels from the middle of the window
  let home = 0; // the same, where all the panes together are in the middle
  let [before, after] = [0, 0]; // pixels of them on either side of the bar
  let held: { key: Element; x: number } | null = null;
  let hovered = false;
  let kept = false; // open, since it was touched
  let reads = false; // a finger takes the page down
  let furthest = scrollY; // it has come the way it goes
  let frame = 0;
  let last = 0;
  let resting = 0;
  let from = { x: 0, y: 0 };

  const middle = (key: Element) => {
    const { left, width } = key.getBoundingClientRect();
    return left + width / 2;
  };
  const isRead = (link: Element) => link.hasAttribute("aria-current");
  const wanted = () => {
    if (scrollY < innerHeight * TOP || dock.querySelector(":focus-visible")) return 1;
    if (!named.matches && !links.some(isRead)) return 1;
    return hovered || kept || (!points.matches && !reads) ? 1 : 0;
  };
  // Where each of them is going.
  const goals = () => {
    const to = wanted();
    return [[open, to] as const, ...links.map((link, i) => [own[i]!, named.matches || isRead(link) ? 1 : 0] as const)];
  };

  const lay = () => {
    dock.style.setProperty("--open", open.at.toFixed(4));
    links.forEach((link, i) => link.style.setProperty("--shown", clamp(Math.max(open.at, own[i]!.at)).toFixed(4)));
    dock.toggleAttribute("data-small", !named.matches && !wanted());
    if (held) {
      const was = parseFloat(dock.style.translate) || 0;
      aside = was + held.x - middle(held.key);
      const { left, right } = dock.getBoundingClientRect();
      aside = Math.max(CLEAR + before - left + was, Math.min(innerWidth - CLEAR - after - right + was, aside));
    }
    // Between two pixels a name is drawn in another way, which has to be made ready.
    const whole = Math.round(aside * devicePixelRatio) / devicePixelRatio;
    dock.style.translate = whole ? `${whole}px` : "";
    // The lens lies on a name that has just moved (lens.ts).
    bar.dispatchEvent(new Event("folds"));
  };
  const draw = (now: number) => {
    const passed = Math.min(0.032, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    let moves = false;
    for (const [one, to] of goals()) {
      one.speed += ((to - one.at) * SPRING - one.speed * DAMPING) * passed;
      one.at += one.speed * passed;
      if (Math.abs(to - one.at) < 0.002 && Math.abs(one.speed) < 0.02) Object.assign(one, spring(to));
      else moves = true;
    }
    if (!held) aside = Math.abs(aside - home) < 0.5 ? home : home + (aside - home) * Math.exp(-HOME * passed);
    lay();
    frame = moves || (!held && aside !== home) ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    if (frame || (goals().every(([one, to]) => one.at === to) && (held || aside === home))) return;
    last = 0;
    frame = requestAnimationFrame(draw);
  };

  // As wide as each name is, with the air beside it: in rem, which grows with a
  // window wider than most (styles/base.css).
  const measure = () => {
    dock.removeAttribute("data-folds");
    if (!named.matches) return;
    const widths = links.map((link) => link.getBoundingClientRect().width);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    links.forEach((link, i) => link.style.setProperty("--wide", `${widths[i]! / rem}rem`));
    dock.setAttribute("data-folds", "");
  };
  const fit = () => {
    measure();
    for (const [one, to] of goals()) Object.assign(one, spring(to));
    if (!held) aside = home;
    lay();
  };
  const scrolled = () => {
    // Not where the end of the page springs back.
    const at = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, scrollY));
    if (reads ? at > furthest : at < furthest) furthest = at;
    else if (Math.abs(at - furthest) > (reads ? UP : DOWN)) [reads, furthest] = [!reads, at];
    return wake;
  };
  const move = ({ pointerType, clientX: x, clientY: y }: PointerEvent) => {
    if (pointerType !== "mouse" || hovered || Math.hypot(x - from.x, y - from.y) < STILL) return;
    from = { x, y };
    clearTimeout(resting);
    resting = window.setTimeout(() => {
      const key = document.elementFromPoint(x, y)?.closest(".dock__bar a");
      if (!key) return;
      hovered = true;
      held = { key, x: middle(key) };
      wake();
    }, RESTS);
  };
  const leave = ({ pointerType }: PointerEvent) => {
    if (pointerType !== "mouse") return;
    clearTimeout(resting);
    hovered = kept = false;
    held = null;
    wake();
  };
  // The first press on a small bar opens it, and leads nowhere yet.
  const press = (event: MouseEvent) => {
    kept = true;
    if (event.detail && "small" in dock.dataset) {
      event.preventDefault();
      event.stopPropagation();
    }
    wake();
  };
  const touched = ({ target }: TouchEvent) => {
    if (!kept || dock.contains(target as Node)) return;
    [kept, reads, furthest] = [false, false, scrollY];
  };

  const alone = sides(dock, (left, right) => {
    [before, after, home] = [left, right, (left - right) / 2];
    wake();
  });
  fit();
  document.fonts.ready.then(fit);
  named.addEventListener("change", fit);
  points.addEventListener("change", fit);
  bar.addEventListener("pointermove", move);
  bar.addEventListener("click", press, true);
  bar.addEventListener("reads", wake);
  dock.addEventListener("pointerleave", leave);
  dock.addEventListener("focusin", wake);
  dock.addEventListener("focusout", wake);
  addEventListener("touchmove", touched, { passive: true });
  const stop = whenMoved(scrolled);
  return () => {
    stop();
    alone();
    cancelAnimationFrame(frame);
    named.removeEventListener("change", fit);
    points.removeEventListener("change", fit);
    clearTimeout(resting);
    bar.removeEventListener("pointermove", move);
    bar.removeEventListener("click", press, true);
    bar.removeEventListener("reads", wake);
    dock.removeEventListener("pointerleave", leave);
    dock.removeEventListener("focusin", wake);
    dock.removeEventListener("focusout", wake);
    removeEventListener("touchmove", touched);
    dock.removeAttribute("data-folds");
    dock.removeAttribute("data-small");
    dock.removeAttribute("style");
    for (const link of links) link.removeAttribute("style");
  };
}
