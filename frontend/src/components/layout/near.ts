// The dock answers the pointer before anything is pressed: what is under it
// comes up a little, what is beside it a little less, and a light in the glass
// goes with it (styles/layout.css).

const REACH = 52; // pixels to either side that still feel it
const QUICK = 26; // how much of what is left it goes in a second
const GROWS = 7; // pixels a name grows by, however long it is
const MOST = 0.2; // and an icon in proportion
const AIR = 40; // pixels beside a name

export function near(dock: HTMLElement) {
  const panes = [...dock.children] as HTMLElement[];
  const keys = [...dock.querySelectorAll<HTMLElement>("a, button")].map((key) => ({ key, up: 0 }));
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;
  let last = 0;

  const draw = (now: number) => {
    const part = 1 - Math.exp(-QUICK * Math.min(0.05, last ? (now - last) / 1000 : 1 / 60));
    last = now;
    let moves = false;
    for (const one of keys) {
      const { left, top, width, height } = one.key.getBoundingClientRect();
      const inside = pointer && pointer.y > top - 8 && pointer.y < top + height + 8;
      const far = inside ? Math.max(0, Math.abs(pointer!.x - left - width / 2) - width / 4) : Infinity;
      const to = Math.max(0, 1 - far / REACH) ** 2;
      one.up += (to - one.up) * part;
      if (Math.abs(to - one.up) < 0.01) one.up = to;
      else moves = true;
      one.key.style.setProperty("--near", one.up.toFixed(3));
      one.key.style.setProperty("--grows", Math.min(MOST, GROWS / Math.max(1, width - AIR)).toFixed(3));
    }
    frame = moves ? requestAnimationFrame(draw) : 0;
  };
  const wake = () => {
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(draw);
  };
  const move = ({ clientX, clientY }: PointerEvent) => {
    pointer = { x: clientX, y: clientY };
    for (const pane of panes) pane.style.setProperty("--at", `${clientX - pane.getBoundingClientRect().left}px`);
    dock.toggleAttribute("data-near", true);
    wake();
  };
  const leave = () => {
    pointer = null;
    dock.removeAttribute("data-near");
    wake();
  };
  // A finger that is lifted has not left, but is gone.
  const lift = ({ pointerType }: PointerEvent) => pointerType !== "mouse" && leave();

  dock.addEventListener("pointermove", move);
  dock.addEventListener("pointerdown", move);
  dock.addEventListener("pointerup", lift);
  dock.addEventListener("pointercancel", leave);
  dock.addEventListener("pointerleave", leave);
  return () => {
    cancelAnimationFrame(frame);
    dock.removeEventListener("pointermove", move);
    dock.removeEventListener("pointerdown", move);
    dock.removeEventListener("pointerup", lift);
    dock.removeEventListener("pointercancel", leave);
    dock.removeEventListener("pointerleave", leave);
    leave();
    cancelAnimationFrame(frame);
  };
}
