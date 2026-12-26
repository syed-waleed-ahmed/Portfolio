// How fast the wheel may take the page along. A flick of it covers many windows,
// and what plays with the scroll would be over before it was seen; so the wheel
// says how far, and the page goes there at a pace of its own, slower while a
// scene plays and slower still while a line is written. It is one slowing down,
// from the scene's line on until the scene is over: a page that stopped for the
// line, went on, and stopped again for the scene would jerk. The keys, the scroll bar,
// a finger and the links of the dock move the page as they always do.

const FAST = 1.5; // windows a second
const SCENE = 0.85; // the same, from where a scene comes in until it is over (home/follow.ts)
const LINE = 0.55; // while the caret writes one, or takes back what it wrote (home/caret.ts)
const SHIFT = 4; // how much of the way to another pace it goes in a second
const AHEAD = 0.55; // windows it may still have to go: it stops soon after the hand
const EASE = 8; // how much of what is left it goes in a second
const LEAST = 1 / 45; // of a second. A machine that takes longer over a picture goes slower instead of leaving pictures out

// What is under the pointer may have something to scroll itself.
function scrolls(target: EventTarget | null, down: boolean) {
  for (let box = target instanceof Element ? target : null; box && box !== document.body; box = box.parentElement) {
    if (box.scrollHeight <= box.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
    if (down ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0) return true;
  }
  return false;
}

export function pace() {
  const root = document.documentElement;
  let at = 0;
  let to = 0;
  let last = 0;
  let frame = 0;
  let speed = FAST;

  const plays = () =>
    [...document.querySelectorAll(".stage:not([data-loose])")].some((stage) => {
      const { top, bottom, height } = stage.getBoundingClientRect();
      return height > innerHeight * 1.4 && top < innerHeight * 0.9 && bottom > innerHeight * 1.25;
    });

  const draw = (now: number) => {
    // Something else has moved the page: it is not ours any more.
    if (Math.abs(scrollY - at) > 2) return stop();
    const passed = last ? Math.min(LEAST, (now - last) / 1000) : 1 / 60;
    last = now;
    const may = to > at && document.querySelector(".line[data-writes]") ? LINE : plays() ? SCENE : FAST;
    speed += (may - speed) * (1 - Math.exp(-SHIFT * passed));
    const most = innerHeight * speed * passed;
    const step = (to - at) * (1 - Math.exp(-EASE * passed));
    at += Math.max(-most, Math.min(most, step));
    if (Math.abs(to - at) < 0.5) at = to;
    scrollTo({ top: at, behavior: "instant" });
    if (at === to) return stop();
    frame = requestAnimationFrame(draw);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const wheel = (event: WheelEvent) => {
    const { deltaX, deltaY, deltaMode, ctrlKey, shiftKey, target } = event;
    if (event.defaultPrevented || ctrlKey || shiftKey || Math.abs(deltaX) > Math.abs(deltaY) || scrolls(target, deltaY > 0)) return;
    event.preventDefault();
    // The opening film holds the page.
    if (document.querySelector(".opening")) return;
    if (!frame) {
      at = to = scrollY;
      last = 0;
      frame = requestAnimationFrame(draw);
    }
    const by = deltaY * (deltaMode === 1 ? 32 : deltaMode === 2 ? innerHeight : 1);
    // The other way is at once the other way.
    if (by * (to - at) < 0) to = at;
    to = Math.max(at - innerHeight * AHEAD, Math.min(at + innerHeight * AHEAD, to + by));
    to = Math.max(0, Math.min(root.scrollHeight - innerHeight, to));
  };
  addEventListener("wheel", wheel, { passive: false });
  // A key or a link may take the page a step so small that it would not be noticed above.
  addEventListener("keydown", stop, true);
  addEventListener("pointerdown", stop, true);
  return () => {
    stop();
    removeEventListener("wheel", wheel);
    removeEventListener("keydown", stop, true);
    removeEventListener("pointerdown", stop, true);
  };
}
