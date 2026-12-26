import { whenMoved } from "@/components/ui/moved.ts";

// While the page is read the dock makes itself small: its names fold away and
// leave their icons. They are all back at the top of the page, for the keyboard,
// and as soon as a pointer rests on one: then the bar grows round that one, which
// stays under the pointer. A pointer on its way across to the panes beside the bar
// would see them run from it, so until it rests nothing moves, and on them
// nothing does. Only for who has such a pointer and room for the names; on a phone
// they are never there (styles/layout.css).

const TOP = 0.12; // windows down the page, where they fold
const SPRING = 520; // how hard they are drawn to where they should be
const DAMPING = 36;
const HOME = 14; // how much of the way back to the middle the bar goes in a second
const RESTS = 60; // milliseconds without a move
const STILL = 3; // pixels that are no move
const CLEAR = 8; // pixels the bar keeps from the sides of the window

export function fold(dock: HTMLElement) {
  const bar = dock.querySelector<HTMLElement>(".dock__bar")!;
  const links = [...bar.querySelectorAll("a")];
  const folds = matchMedia("(min-width: 48rem) and (min-height: 30.01rem) and (hover: hover)");
  let open = 1;
  let speed = 0;
  let aside = 0; // pixels from the middle of the window
  let held: { key: Element; x: number } | null = null;
  let hovered = false;
  let frame = 0;
  let last = 0;
  let resting = 0;
  let from = { x: 0, y: 0 };

  const middle = (key: Element) => {
    const { left, width } = key.getBoundingClientRect();
    return left + width / 2;
  };
  const wanted = () => (!folds.matches || hovered || scrollY < innerHeight * TOP || dock.querySelector(":focus-visible") ? 1 : 0);

  const lay = () => {
    dock.style.setProperty("--open", open.toFixed(4));
    if (held) {
      aside += held.x - middle(held.key);
      const { left, right } = dock.getBoundingClientRect();
      const was = parseFloat(dock.style.translate) || 0;
      aside = Math.max(CLEAR - left + was, Math.min(innerWidth - CLEAR - right + was, aside));
    }
    dock.style.translate = aside ? `${aside.toFixed(2)}px` : "";
    // The lens lies on a name that has just moved (lens.ts).
    bar.dispatchEvent(new Event("folds"));
  };
  const draw = (now: number) => {
    const passed = Math.min(0.032, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    const to = wanted();
    speed += ((to - open) * SPRING - speed * DAMPING) * passed;
    open += speed * passed;
    if (Math.abs(to - open) < 0.002 && Math.abs(speed) < 0.02) [open, speed] = [to, 0];
    if (!held) aside = Math.abs(aside) < 0.5 ? 0 : aside * Math.exp(-HOME * passed);
    lay();
    frame = open !== to || (!held && aside) ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    if (frame || (open === wanted() && (held || !aside))) return;
    last = 0;
    frame = requestAnimationFrame(draw);
  };

  // As wide as each name is, with the air beside it: in rem, which grows with a
  // window wider than most (styles/base.css).
  const measure = () => {
    dock.removeAttribute("data-folds");
    if (!folds.matches) return;
    const widths = links.map((link) => link.getBoundingClientRect().width);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    links.forEach((link, i) => link.style.setProperty("--wide", `${widths[i]! / rem}rem`));
    dock.setAttribute("data-folds", "");
  };
  const fit = () => {
    measure();
    open = wanted();
    lay();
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
  const leave = () => {
    clearTimeout(resting);
    hovered = false;
    held = null;
    wake();
  };

  fit();
  document.fonts.ready.then(fit);
  folds.addEventListener("change", fit);
  bar.addEventListener("pointermove", move);
  dock.addEventListener("pointerleave", leave);
  dock.addEventListener("focusin", wake);
  dock.addEventListener("focusout", wake);
  const stop = whenMoved(wake);
  return () => {
    stop();
    cancelAnimationFrame(frame);
    folds.removeEventListener("change", fit);
    clearTimeout(resting);
    bar.removeEventListener("pointermove", move);
    dock.removeEventListener("pointerleave", leave);
    dock.removeEventListener("focusin", wake);
    dock.removeEventListener("focusout", wake);
    dock.removeAttribute("data-folds");
    dock.removeAttribute("style");
    for (const link of links) link.style.removeProperty("--wide");
  };
}
