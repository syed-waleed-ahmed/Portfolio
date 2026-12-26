import { END, whenMoved } from "@/components/ui/moved.ts";

const PULL = 3600; // gravity, in pixels a second a second
const READ = 450; // milliseconds the line stands before the caret wants to go on
const STEP = 0.002; // seconds, so small that the net holds
const DRAWN = 24; // pixels a finger draws on at the end before it counts
const RESTS = ".caret[data-here][data-rests]:not([data-comes])"; // it has come, and has nothing more to write

// The caret steps off its line, lands in the net, is thrown up by it, lands
// again and is thrown back to where it stood. The net gives way under it and
// swings on when it has gone.
function tries(caret: HTMLElement, net: SVGSVGElement, lands: () => void, done: () => void) {
  const path = net.firstElementChild!;
  const from = caret.getBoundingClientRect();
  const under = net.getBoundingClientRect();
  const floor = under.top + 4 - from.bottom;
  const at = (x: number) => ((from.left + from.width / 2 + x - under.left) / under.width) * 100;
  // It stays over the net, and so in the window, however little room is beside it.
  const room = Math.max(0, under.right - from.right);
  let [x, y, vx, vy] = [0, 0, Math.min(from.width * 4.2, room * 0.8), -Math.sqrt(2 * PULL * from.height * 0.5)];
  let [bend, swing] = [0, 0]; // of the net
  let landed = 0;
  let inside = false;
  let home = false;
  let last = 0;
  let frame = 0;

  const step = (t: number) => {
    if (!home) {
      x = Math.min(room, x + vx * t);
      y += vy * t;
      vy += PULL * t;
      if (y > floor) {
        if (!inside) landed++;
        inside = true;
        vx *= 1 - 6 * t;
        vy -= ((y - floor) * 900 + vy * 5) * t;
      } else if (inside) {
        inside = false;
        if (landed === 3) {
          // Thrown so that it comes down where it stood.
          const over = from.height * 0.5;
          vy = -Math.sqrt(2 * PULL * (floor + over));
          vx = -x / ((-vy + Math.sqrt(2 * PULL * over)) / PULL);
        }
      }
      if (landed === 3 && !inside && vy > 0 && y >= 0) {
        [home, x, y] = [true, 0, 0];
        lands();
      }
    }
    if (inside) [bend, swing] = [y - floor, vy];
    else {
      swing -= (bend * 1500 + swing * 7) * t;
      bend += swing * t;
    }
  };

  const draw = (now: number) => {
    const passed = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const steps = Math.ceil(passed / STEP);
    for (let i = 0; i < steps; i++) step(passed / steps);
    caret.style.transform = home ? "" : `translate(${x}px, ${y}px) rotate(${Math.max(-18, Math.min(18, vx * 0.06))}deg)`;
    const here = at(x);
    path.setAttribute("d", `M0 4Q${here / 2} ${4 + bend * 0.2} ${here} ${4 + bend}Q${(100 + here) / 2} ${4 + bend * 0.2} 100 4`);
    if (home && Math.abs(bend) < 0.2 && Math.abs(swing) < 4) return end();
    frame = requestAnimationFrame(draw);
  };
  const end = () => {
    cancelAnimationFrame(frame);
    caret.style.transform = "";
    caret.removeAttribute("data-flies");
    path.setAttribute("d", "M0 4H100");
    done();
  };
  caret.toggleAttribute("data-flies", true);
  frame = requestAnimationFrame(draw);
  return end;
}

// It lands with a weight: from there on the letters jump, one after the other.
function jumps(root: HTMLElement) {
  const letters = [...root.querySelectorAll<HTMLElement>(".line__letter[data-on]")].reverse();
  letters.forEach((letter, i) =>
    letter.animate(
      { translate: ["0", "0 -0.45em", "0"], easing: ["cubic-bezier(0.2, 0.7, 0.5, 1)", "cubic-bezier(0.5, 0, 0.8, 0.4)"] },
      { duration: 340, delay: i * 20 }
    )
  );
}

export function respect(root: HTMLElement) {
  const net = root.querySelector("svg")!;
  let written = false;
  let trying: (() => void) | undefined;
  let tried = false;
  let soon = 0;

  const again = () => {
    const caret = root.querySelector<HTMLElement>(RESTS);
    if (!caret || trying || soon) return;
    tried = true;
    trying = tries(
      caret,
      net,
      () => jumps(root),
      () => (trying = undefined)
    );
  };
  const atEnd = () => document.documentElement.scrollHeight - innerHeight - scrollY < END;
  const look = () => {
    if (!atEnd()) tried = false;
    else if (written && !tried) again();
  };

  const wrote = new MutationObserver(() => {
    const rests = !!root.querySelector(RESTS);
    if (rests === written) return;
    written = rests;
    clearTimeout(soon);
    // The page has been taken back up under it.
    if (!rests) trying?.();
    soon = written
      ? window.setTimeout(() => {
          soon = 0;
          look();
        }, READ)
      : 0;
  });
  wrote.observe(root, { attributeFilter: ["data-here", "data-comes", "data-rests"], subtree: true });
  const stop = whenMoved(look);
  // Whoever goes on scrolling at the end sees it try again.
  const wheel = ({ deltaY }: WheelEvent) => {
    if (deltaY > 0 && atEnd()) again();
  };
  let finger = 0;
  const touches = ({ type, touches: [touch] }: TouchEvent) => {
    if (type === "touchstart") finger = touch!.clientY;
    else if (finger - touch!.clientY > DRAWN && atEnd()) again();
  };
  addEventListener("wheel", wheel, { passive: true });
  addEventListener("touchstart", touches, { passive: true });
  addEventListener("touchmove", touches, { passive: true });

  return () => {
    stop();
    wrote.disconnect();
    clearTimeout(soon);
    trying?.();
    removeEventListener("wheel", wheel);
    removeEventListener("touchstart", touches);
    removeEventListener("touchmove", touches);
  };
}
