import { END, whenMoved } from "@/components/ui/moved.ts";

const FRAME = 1 / 60;
const PULL = 3600; // gravity, in pixels a second a second
const GIVES = [0.34, 0.3] as const; // how much of its speed a letter keeps, each time it lands
const RISES = 2.5; // times as fast as they fell, the letters go back up

// A letter's way down, and what is left of its fall in it when it lands.
function drop(letter: HTMLElement, from: number, lean: number, wait: number) {
  const falls = Math.sqrt((2 * from) / PULL);
  // A jump lasts up and down again: twice the fall that would give it its speed.
  const high = 2 * falls * GIVES[0];
  const low = high * GIVES[1];
  const whole = falls + high + low;
  const frames = Array.from({ length: Math.ceil(whole / FRAME) + 1 }, (_, i) => {
    let t = Math.min(whole, i * FRAME);
    if (t < falls) return { translate: `0 ${(PULL * t * t) / 2 - from}px`, rotate: `${lean * (1 - (t / falls) * 0.8)}deg`, scale: "0.96 1.05" };
    t -= falls;
    const first = t < high;
    const last = first ? high : low;
    if (!first) t -= high;
    const flat = Math.max(0, 1 - t / 0.09) * (first ? 1 : 0.35); // it is pressed together, and springs back
    return {
      translate: `0 ${(PULL * t * (t - last)) / 2}px`,
      rotate: `${first ? lean * 0.2 * (1 - (2 * t) / last) : -lean * 0.2 * (1 - t / last)}deg`,
      scale: `${1 + 0.12 * flat} ${1 - 0.2 * flat}`,
    };
  });
  return letter.animate(frames, { duration: whole * 1000, delay: wait * 1000, fill: "backwards" });
}

// The caret steps off its line, lands in the net, is thrown up by it, lands
// again and is thrown back to where it stood. The net gives way under it and
// swings on when it has gone.
function tries(caret: HTMLElement, net: SVGSVGElement, done: () => void) {
  const path = net.firstElementChild!;
  const from = caret.getBoundingClientRect();
  const under = net.getBoundingClientRect();
  const floor = under.top + 4 - from.bottom;
  const at = (x: number) => ((from.left + from.width / 2 + x - under.left) / under.width) * 100;
  let [x, y, vx, vy] = [0, 0, from.width * 4.2, -Math.sqrt(2 * PULL * from.height * 0.5)];
  let [bend, swing] = [0, 0]; // of the net
  let landed = 0;
  let inside = false;
  let home = false;
  let last = 0;
  let frame = 0;

  const step = (t: number) => {
    if (!home) {
      x += vx * t;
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
      if (landed === 3 && !inside && vy > 0 && y >= 0) [home, x, y] = [true, 0, 0];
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
    // In steps so small that the net holds.
    for (let i = 0; i < 8; i++) step(passed / 8);
    caret.style.translate = home ? "" : `${x}px ${y}px`;
    caret.style.rotate = home ? "" : `${Math.max(-18, Math.min(18, vx * 0.06))}deg`;
    const here = at(x);
    path.setAttribute("d", `M0 4Q${here / 2} ${4 + bend * 0.2} ${here} ${4 + bend}Q${(100 + here) / 2} ${4 + bend * 0.2} 100 4`);
    if (home && Math.abs(bend) < 0.2 && Math.abs(swing) < 4) return end();
    frame = requestAnimationFrame(draw);
  };
  const end = () => {
    cancelAnimationFrame(frame);
    caret.style.translate = caret.style.rotate = "";
    caret.removeAttribute("data-flies");
    path.setAttribute("d", "M0 4H100");
    done();
  };
  caret.toggleAttribute("data-flies", true);
  frame = requestAnimationFrame(draw);
  return end;
}

export function land(root: HTMLElement) {
  const words = root.querySelector<HTMLElement>(".goodbye__words")!;
  const letters = [...words.querySelectorAll("b")];
  const net = root.querySelector("svg")!;
  let falling: Animation[] = [];
  let down = false;
  let landed = false;
  let fell = 0; // how many times, so that a fall that was taken back lands nowhere
  let trying: (() => void) | undefined;
  let tried = false;
  let soon = 0;

  // The lower line first, or the upper one would have nothing to land on.
  const fall = () => {
    down = true;
    const mine = ++fell;
    // It was on its way back up, and turns round where it is.
    if (falling.length) {
      for (const one of falling) one.updatePlaybackRate(1);
      return arrive(mine);
    }
    words.removeAttribute("data-waits");
    const under = words.lastElementChild!;
    falling = letters.map((letter, i) => {
      const chance = (i * 0.618034) % 1;
      const wait = (under.contains(letter) ? 0 : 0.5) + chance * 0.4;
      // A jump to the end of the page may leave them above the window already.
      const high = Math.max(0, letter.getBoundingClientRect().bottom) + 60;
      return drop(letter, high, (chance - 0.5) * 120, wait);
    });
    arrive(mine);
  };
  const arrive = (mine: number) =>
    void Promise.all(falling.map((one) => one.finished))
      .then(() => {
        if (mine !== fell) return;
        landed = true;
        look();
      })
      .catch(() => {});
  const clear = () => {
    for (const one of falling) one.cancel();
    falling = [];
    words.toggleAttribute("data-waits", true);
  };
  // Scrolling back takes it back, as it does everything else on the page: at one
  // place of the page the letters are either down or still up there.
  const rise = () => {
    down = landed = false;
    const mine = ++fell;
    for (const one of falling) {
      one.updatePlaybackRate(-RISES);
      one.play();
    }
    void Promise.all(falling.map((one) => one.finished))
      .then(() => mine === fell && clear())
      .catch(() => {});
  };
  // The caret, once it is here and has nothing more to write.
  const again = () => {
    const caret = root.querySelector<HTMLElement>(".caret[data-here][data-rests]:not([data-flies])");
    if (!caret || trying || !landed) return;
    tried = true;
    trying = tries(caret, net, () => (trying = undefined));
  };
  const atEnd = () => document.documentElement.scrollHeight - innerHeight - scrollY < END;

  function look() {
    const { top, bottom } = words.getBoundingClientRect();
    const seen = bottom < innerHeight || atEnd();
    if (top > innerHeight) {
      if (!down && "waits" in words.dataset) return;
      fell++;
      down = landed = false;
      clear();
    } else if (seen && !down) fall();
    else if (!seen && down) rise();
    if (!atEnd()) tried = false;
    else if (!tried) soon = window.setTimeout(() => atEnd() && !tried && again(), 500);
  }
  const stop = whenMoved(look);
  // Whoever goes on scrolling at the end sees it try again.
  const wheel = ({ deltaY }: WheelEvent) => {
    if (deltaY > 0 && atEnd()) again();
  };
  // A letter that is pointed at jumps.
  const poke = ({ target }: Event) => {
    if (!(target instanceof HTMLElement) || !letters.includes(target) || target.getAnimations().length) return;
    drop(target, target.offsetHeight * 0.3, 14, 0);
  };
  addEventListener("wheel", wheel, { passive: true });
  words.addEventListener("pointerover", poke);

  return () => {
    stop();
    clearTimeout(soon);
    trying?.();
    removeEventListener("wheel", wheel);
    words.removeEventListener("pointerover", poke);
    words.removeAttribute("data-waits");
    for (const one of falling) one.cancel();
  };
}
