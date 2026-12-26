import { clamp } from "@/components/ui/ease.ts";
import { way, whenMoved } from "@/components/ui/moved.ts";
import { byFinger } from "@/later.ts";

// Pinned, in windows:
const SOFT = 1; // over so much of the scroll it comes to its place, and leaves it again
const EARLY = 0.35; // how long before it is there it begins
const DONE = 0.25; // and how long before the page lets go of it it is at its end

// Under a finger:
const LENGTH = 2.1; // seconds a scene plays by itself, and half a second more as it starts and comes to rest
const REST = 0.15; // the part of it in which it comes to rest
const WAITS = 1; // seconds at most for its film, while the caret writes the line over it
const SEEN = 0.5; // how much of it, or of the window, is seen before it begins
const PULL = 4.5; // how soon it goes at the speed it should have
const BACK = 3.2; // times it could be wound back in a second
const HAND = 24; // how closely it goes after the finger
const FLING = 2.2; // and at most how fast it goes on without it
const REACH = 1.25; // times it is played by a finger that goes all the way across
const SLOP = 9; // pixels until a finger is drawing it, and not resting on it
const LEAST = 1 / 15; // of a second. A phone that takes longer over a picture goes slower instead of leaving pictures out

// Where --go stands, which the style sheets draw a scene from. Not on the whole
// stage: the line over the scene would be worked out again, letter by letter, in
// every frame.
const sceneOf = (root: HTMLElement) => root.querySelector<HTMLElement>(".stage__scene")!;

// The scenes that are playing by themselves at the moment. What can wait does (ui/play.ts).
export const playing = new Set<HTMLElement>();

// How far the page has come past the place where a scene is pinned, and how far it
// goes on until it lets go of it, in windows. Nothing, if it is not pinned.
function pinOf(root: HTMLElement) {
  const view = root.firstElementChild as HTMLElement;
  if (getComputedStyle(view).position !== "sticky") return null;
  const { top, height } = root.getBoundingClientRect();
  const high = view.offsetHeight;
  return { past: ((innerHeight - high) / 2 - top) / innerHeight, long: (height - high) / innerHeight };
}

// A page that stops at a scene from one moment to the next seems to be stuck. So
// the scene slows down into its place, drifts on while it plays, and is taken
// along again as softly: by so many windows it lies lower than where it is pinned,
// or higher. The way of something that goes from standing to the page's own speed.
const starts = (t: number) => (t <= 0 ? 0 : t >= 1 ? t - 0.5 : t ** 3 - t ** 4 / 2);
const drifts = (past: number, long: number) => SOFT * (starts(past / SOFT + 0.5) - starts((past - long) / SOFT + 0.5)) - Math.min(long, Math.max(0, past));

// How far a scene (Stage.tsx) has gone, from 0 to 1. Pinned, it goes with the
// scroll, and is over as the page moves on; in a low window, with its own place; on a phone, with the time.
export function gone(root: HTMLElement) {
  const scene = sceneOf(root);
  if (byFinger()) return Number(scene.style.getPropertyValue("--go") || 1);
  const pin = pinOf(root);
  if (pin) return clamp((pin.past + EARLY) / (pin.long + EARLY - DONE));
  return clamp((innerHeight * 0.85 - scene.getBoundingClientRect().top) / (innerHeight * 0.75));
}

// Under a finger a scene is not pinned, and plays by itself each time the page
// brings it into the window, from above or from below. While nobody can see it, it
// is set back. A tap winds it back and lets it go again, and a finger drawn across
// it takes it along: let go, it goes on as fast as the finger was, and then at its
// own pace to its end. So it never stands still half way. "goes" tells its film.
function plays(root: HTMLElement) {
  const scene = sceneOf(root);
  const film = root.querySelector<HTMLElement>(".film");
  let at = 1; // how far it has gone
  let speed = 0; // times it would play in a second
  let fresh = false; // it is set back, and has not been seen since
  let seen = false; // there is enough of it in the window
  let waits = 0; // until it begins: the seconds that are left for its film to come
  let back = false; // it is being wound back
  let held: number | undefined; // where the finger has it
  let from: { x: number; y: number; at: number } | undefined; // where the finger came down
  let frame = 0;
  let last = 0;

  const put = (to: number) => {
    at = to;
    scene.style.setProperty("--go", at.toFixed(4));
    root.dispatchEvent(new Event("goes"));
  };
  const rest = () => {
    cancelAnimationFrame(frame);
    frame = speed = 0;
    back = false;
    playing.delete(root);
  };
  const step = (now: number) => {
    const passed = Math.max(0.001, Math.min(LEAST, (now - last) / 1000));
    last = now;
    frame = requestAnimationFrame(step);
    if (waits > 0) {
      if (way.on) return; // the page is not there yet
      if (!seen) {
        rest();
        fresh = true;
        return;
      }
      if (film && "soon" in film.dataset && (waits -= passed) > 0) return;
      waits = 0;
    }
    playing.add(root);
    const nears = (rate: number) => 1 - Math.exp(-rate * passed);
    if (held !== undefined) {
      const to = at + (held - at) * nears(HAND);
      speed += ((to - at) / passed - speed) * nears(HAND);
      if (to.toFixed(4) !== at.toFixed(4)) put(to);
      return;
    }
    const own = Math.min(1, 0.25 + (1 - at) / REST) / LENGTH;
    speed += back ? (-BACK - speed) * nears(HAND) : (own - speed) * nears(PULL);
    put(clamp(at + speed * passed));
    if (at === 0) {
      speed = 0;
      back = false;
    } else if (at === 1 && !back) rest();
  };
  const goes = () => {
    fresh = false;
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  const comes = new IntersectionObserver(
    (entries) => {
      const { boundingClientRect, intersectionRect, rootBounds } = entries.at(-1)!;
      seen = intersectionRect.height >= Math.min(boundingClientRect.height, rootBounds!.height) * SEEN;
      if (!fresh || !seen) return;
      waits = WAITS;
      goes();
    },
    { rootMargin: "0% 0% -12%", threshold: Array.from({ length: 21 }, (_, i) => i / 20) } // without the dock
  );
  const leaves = new IntersectionObserver((entries) => {
    const { isIntersecting } = entries.at(-1)!;
    root.toggleAttribute("data-seen", isIntersecting);
    if (isIntersecting || fresh) return;
    rest();
    held = from = undefined;
    fresh = true;
    put(0);
  });

  // Up and down the page goes under it as anywhere, and a page that has been made
  // larger by hand goes in every direction.
  const larger = () => (visualViewport?.scale ?? 1) > 1.02;
  const allow = () => (scene.style.touchAction = larger() ? "" : "pan-y pinch-zoom");
  const down = ({ isPrimary, clientX: x, clientY: y }: PointerEvent) => {
    held = undefined;
    from = isPrimary && !larger() ? { x, y, at } : undefined;
  };
  const move = ({ isPrimary, clientX: x, clientY: y }: PointerEvent) => {
    if (!from || !isPrimary) return;
    if (held === undefined) {
      const far = Math.abs(x - from.x);
      if (far < SLOP || far < Math.abs(y - from.y) * 1.3 || !getSelection()!.isCollapsed) return;
      // At its end there is nothing more to come: drawn on, it begins again.
      from = { x, y, at: at === 1 && x > from.x ? 0 : at };
      waits = 0;
      back = false;
      goes();
    }
    held = clamp(from.at + ((x - from.x) / scene.clientWidth) * REACH);
  };
  const up = () => {
    held = from = undefined;
    speed = Math.max(-FLING, Math.min(FLING, speed));
  };
  const tap = ({ target }: MouseEvent) => {
    if ((target as Element).closest("a, button, summary")) return;
    waits = 0;
    back = true;
    goes();
  };
  const hand = Object.entries({ pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, click: tap }) as [string, EventListener][];

  // Who opens the page in the middle of a scene finds it finished.
  const { top, bottom } = scene.getBoundingClientRect();
  fresh = !scrollY || top > innerHeight || bottom < 0;
  put(fresh ? 0 : 1);
  allow();
  for (const [event, listener] of hand) scene.addEventListener(event, listener);
  visualViewport?.addEventListener("resize", allow);
  comes.observe(scene);
  leaves.observe(root);
  return () => {
    rest();
    comes.disconnect();
    leaves.disconnect();
    visualViewport?.removeEventListener("resize", allow);
    for (const [event, listener] of hand) scene.removeEventListener(event, listener);
    scene.removeAttribute("style");
    root.removeAttribute("data-seen");
  };
}

// Tells it to the scene's style sheet, which draws the rest. Scrolling back
// takes it back. A scene that does not fit over the dock, for its words are long
// or set large, gives up its air first, and if that is not enough it is not
// pinned: the end of it would never be seen.
export function follow(root: HTMLElement) {
  if (byFinger()) return plays(root);
  const scene = sceneOf(root);
  const view = root.firstElementChild as HTMLElement;
  // Where its last thing ends as laid out: what the scene moves does not count.
  const end = () => Math.max(...[...scene.children].map((part) => (part instanceof HTMLElement ? part.offsetTop + part.offsetHeight : 0))) - scene.offsetTop;
  const fits = () => end() <= scene.clientHeight + 1;
  const measured = () => `${innerWidth} ${innerHeight} ${scene.clientHeight} ${end()}`;
  let seen = "";
  let went = "";
  let lies = 0; // pixels
  const fit = () => {
    if (measured() === seen) return;
    root.removeAttribute("data-loose");
    root.removeAttribute("data-tight");
    if (!fits()) {
      root.setAttribute("data-tight", "");
      if (!fits()) {
        root.removeAttribute("data-tight");
        root.setAttribute("data-loose", "");
      }
    }
    seen = measured();
  };
  fit();
  const settle = whenMoved(() => {
    const pin = pinOf(root);
    // Whole pixels of the screen, or its words would be blurred where they come to rest.
    const to = pin ? Math.round(drifts(pin.past, pin.long) * innerHeight * devicePixelRatio) / devicePixelRatio : 0;
    if (to === lies) return;
    return () => (view.style.translate = `0 ${(lies = to)}px`);
  }, true);
  const stop = whenMoved(() => {
    const go = gone(root).toFixed(4);
    if (go === went) return;
    return () => scene.style.setProperty("--go", (went = go));
  });
  const resized = new ResizeObserver(fit);
  for (const part of [root, scene, ...scene.children]) resized.observe(part);
  return () => {
    settle();
    stop();
    resized.disconnect();
    view.removeAttribute("style");
    scene.removeAttribute("style");
    root.removeAttribute("data-loose");
    root.removeAttribute("data-tight");
  };
}
