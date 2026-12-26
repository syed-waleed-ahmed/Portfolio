// The dock answers the pointer before anything is pressed: the icon under it
// comes up a little, the one beside it a little less (styles/layout.css). A name
// stays as it is, in line with the others. Nothing is painted that was not there
// before: a light in the glass under the pointer held the page up for half a
// second the first time, while the browser made ready to draw it.
//
// What is pressed gives way under the finger, and springs back as it is let go.
//
// The pane with the theme and the language does not grow under the pointer as the
// bar does (fold.ts). A light in it goes from the one to the other instead, its
// front first, like the lens in the bar.

const REACH = 52; // pixels to either side that still feel it
const QUICK = 26; // how much of what is left it goes in a second
const GIVES = 0.86; // how small what is pressed becomes
const PRESS = 90; // milliseconds until it is
const SLIDES = 17; // how much of what is left of its way the light goes in a second
const SPRINGS = { transform: [`scale(${GIVES})`, "scale(1.13)", "scale(0.97)", "scale(1)"], offset: [0, 0.38, 0.7, 1] };

export function near(dock: HTMLElement) {
  // They start a hair up and go down at once: the first time an icon is drawn at
  // another size the browser has to make ready for it, and that would be the first press.
  const keys = [...dock.querySelectorAll<HTMLElement>("a, button")].map((key) => ({ key, up: 0.02 }));
  const light = dock.querySelector<HTMLElement>(".dock__light")!;
  const lights = { at: 0, strong: 0 };
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;
  let last = 0;

  const draw = (now: number) => {
    const passed = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    const part = 1 - Math.exp(-QUICK * passed);
    last = now;
    let moves = false;
    let lit: HTMLElement | undefined;
    for (const one of keys) {
      const { left, top, width, height } = one.key.getBoundingClientRect();
      const inside = pointer && pointer.y > top - 8 && pointer.y < top + height + 8;
      const far = inside ? Math.max(0, Math.abs(pointer!.x - left - width / 2) - width / 4) : Infinity;
      const to = Math.max(0, 1 - far / REACH) ** 2;
      if (far < width / 4 && one.key.parentElement === light.parentElement) lit = one.key;
      one.up += (to - one.up) * part;
      if (Math.abs(to - one.up) < 0.01) one.up = to;
      else moves = true;
      one.key.style.setProperty("--near", one.up.toFixed(3));
    }
    // It appears where it is wanted, and only then goes about.
    const to = lit ? lit.offsetLeft : lights.at;
    if (lights.strong < 0.05) lights.at = to;
    lights.at += (to - lights.at) * (1 - Math.exp(-SLIDES * passed));
    lights.strong += (Number(Boolean(lit)) - lights.strong) * part;
    if (Math.abs(to - lights.at) < 0.2) lights.at = to;
    else moves = true;
    if (Math.abs(Number(Boolean(lit)) - lights.strong) < 0.01) lights.strong = Number(Boolean(lit));
    else moves = true;
    const fast = Math.min(1, Math.abs(to - lights.at) / Math.max(1, light.offsetWidth));
    light.style.left = `${lights.at}px`;
    light.style.opacity = lights.strong.toFixed(3);
    light.style.scale = `${1 + 0.3 * fast} ${1 - 0.14 * fast}`;
    frame = moves ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(draw);
  };
  const move = ({ clientX, clientY }: PointerEvent) => {
    pointer = { x: clientX, y: clientY };
    wake();
  };
  const leave = () => {
    pointer = null;
    wake();
  };
  let pressed: Animation[] = [];
  const press = (event: PointerEvent) => {
    move(event);
    const key = !event.button && (event.target as Element).closest("a, button");
    if (!key) return;
    release();
    pressed = [...key.children].map((part) => part.animate({ transform: `scale(${GIVES})` }, { duration: PRESS, easing: "ease-out", fill: "forwards" }));
  };
  // However short the press was, it has been felt.
  const release = () => {
    for (const one of pressed) {
      const { target } = one.effect as KeyframeEffect;
      one.finished.then(
        () => {
          target!.animate(SPRINGS, { duration: 420, easing: "ease-out" });
          one.cancel();
        },
        () => {}
      );
    }
    pressed = [];
  };
  // A finger that is lifted has not left, but is gone.
  const lift = ({ pointerType }: PointerEvent) => pointerType !== "mouse" && leave();

  wake();
  dock.addEventListener("pointermove", move);
  dock.addEventListener("pointerdown", press);
  dock.addEventListener("pointerup", lift);
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  dock.addEventListener("pointercancel", leave);
  dock.addEventListener("pointerleave", leave);
  return () => {
    cancelAnimationFrame(frame);
    dock.removeEventListener("pointermove", move);
    dock.removeEventListener("pointerdown", press);
    dock.removeEventListener("pointerup", lift);
    removeEventListener("pointerup", release);
    removeEventListener("pointercancel", release);
    dock.removeEventListener("pointercancel", leave);
    dock.removeEventListener("pointerleave", leave);
    leave();
    cancelAnimationFrame(frame);
  };
}
