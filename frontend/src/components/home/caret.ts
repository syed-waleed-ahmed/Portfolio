import { clamp, smooth } from "@/components/ui/ease.ts";
import { END, way, whenMoved } from "@/components/ui/moved.ts";
import { travel } from "@/components/ui/travel.ts";
import { byFinger } from "@/later.ts";

// The caret writes a line in the room between two sections, at the pace of the
// scroll, and waits behind its full stop until there is somewhere else to go
// (ui/travel.ts). It takes back what it wrote wrong, and scrolling back unwrites
// everything.
//
// Each position of the page is one state of the writing, so it stands still when
// the visitor does. But nobody reads as fast as a finger throws a page: it goes
// to that state at the speed of a hand on the keys, and the wheel waits for it
// (layout/pace.ts). A finger does not wait: there a line is written to its end
// once it is in the window, wherever the page goes meanwhile.

const LOW = 0.95; // of the window's height: where a line is as it is begun
const HIGH = 0.5; // and as it is finished
const LEAST = 0.2; // windows from the one to the other
const EDGE = 24; // pixels at the head of the window in which nobody reads a line any more
const DOUBT = 7; // keystrokes before it takes back what it wrote
const HAND = 50; // keystrokes a second, at most
const BACK = 4; // times as fast as that it is all unwritten again, or finished where the caret has gone on

const make = (name: string, text = "") => {
  const span = document.createElement("span");
  span.className = name;
  span.textContent = text;
  return span;
};

// Takes a line apart into letters, and shows as many keystrokes of it as it is
// asked to. For a screen reader the line stays whole.
function writing(line: HTMLElement) {
  const keys: { at: number; letter: HTMLElement; on: boolean; place?: string }[] = [];
  const original = [...line.childNodes];
  const drawn = make("line__drawn");
  drawn.ariaHidden = "true";
  let count = 0;
  let written = 0; // keys that have been pressed

  // A word never breaks in the middle, though each of its letters moves alone.
  const write = (text: string, into: HTMLElement) =>
    text.split(/(\s+)/).flatMap((word) => {
      if (!word.trim()) {
        into.append(word);
        return [];
      }
      const box = into.appendChild(make("line__word"));
      return [...word].map((sign) => {
        const letter = box.appendChild(make("line__letter", sign));
        keys.push({ at: ++count, letter, on: true });
        return letter;
      });
    });

  for (const part of original) {
    const slip = part instanceof HTMLElement && part.dataset.slip;
    if (!slip) {
      write(part.textContent!, drawn);
      continue;
    }
    const place = drawn.appendChild(make("line__slip"));
    const wrong = write(slip, place.appendChild(make("line__guess")));
    count += DOUBT;
    for (const letter of wrong.reverse()) keys.push({ at: (count += 0.6), letter, on: false });
    write(part.textContent!, place.appendChild(make("line__meant")));
  }
  line.replaceChildren(make("visually-hidden", line.textContent!), drawn);

  const first = keys[0]!.letter;
  let begins = "";
  const stand = (caret: HTMLElement) => (caret.style.translate = keys[written - 1]?.place ?? begins);

  return {
    length: count + 7,

    // Where the caret stands beside each letter, asked once and not at every
    // stroke: where the letter stands, that is, and not where it is falling from.
    measure(caret: HTMLElement) {
      const beside = ({ offsetLeft, offsetTop, offsetWidth, offsetHeight }: HTMLElement, on: boolean) =>
        `${offsetLeft + (on ? Math.round(offsetWidth * 1.06) : 0)}px ${Math.round(offsetTop + offsetHeight * 0.12)}px`;
      begins = beside(first, false);
      for (const key of keys) key.place = beside(key.letter, key.on);
      const high = first.offsetHeight;
      caret.style.width = `${high * 0.42}px`;
      caret.style.height = `${high * 0.76}px`;
      stand(caret);
    },

    show(here: number, caret: HTMLElement) {
      const next = keys.findIndex(({ at }) => at > here);
      const upTo = next < 0 ? keys.length : next;
      if (upTo === written) return;
      const few = Math.abs(upTo - written) < 14;
      while (written < upTo) {
        const { letter, on } = keys[written++]!;
        letter.toggleAttribute("data-on", on);
        if (on && few) letter.animate({ transform: ["translateY(-0.4em) rotate(10deg)", "none"] }, { duration: 260, easing: "cubic-bezier(0.3, 1.7, 0.5, 1)" });
      }
      while (written > upTo) {
        const { letter, on } = keys[--written]!;
        letter.toggleAttribute("data-on", !on);
      }
      stand(caret);
    },

    undo: () => line.replaceChildren(...original),
  };
}

// The line of Line.tsx, begun as it comes up the window and finished half way.
export function say(root: HTMLElement) {
  const text = writing(root.querySelector<HTMLElement>(".line__text")!);
  const caret = root.appendChild(make("caret caret--writes"));
  const sheets = [...root.querySelectorAll<HTMLElement>("[data-rises]")];

  const finger = byFinger();
  let aim = 0; // keystrokes it should be at, where the page is
  let at: number | undefined; // and is at
  let last = 0;
  let frame = 0;

  const draw = () => {
    const here = at! / text.length;
    text.show(at!, caret);
    caret.toggleAttribute("data-rests", here === 1);
    root.toggleAttribute("data-writes", aim > 0 && here < 1);
    // One sheet after the other, each from further round than it will lie.
    sheets.forEach((sheet, i) => {
      const risen = smooth(clamp(here * 1.8 - 0.55 - i * 0.25));
      sheet.style.translate = risen < 1 ? `0 ${(1 - risen) * 45}%` : "";
      sheet.style.rotate = risen < 1 ? `${(1 - risen) * (i ? -12 : 12)}deg` : "";
      sheet.style.opacity = risen < 1 ? `${clamp(risen * 3)}` : "";
    });
  };
  const step = (now: number) => {
    const passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame = 0;
    // Nothing is written before the caret has come down to write it (begin).
    const waits = aim > at! && trip.passed() < 0;
    if (!waits) at = Math.min(at! + HAND * (trip.passed() > 0 ? BACK : 1) * passed, Math.max(at! - HAND * BACK * passed, aim));
    draw();
    if (at === aim) trip.finished();
    else if (!waits) frame = requestAnimationFrame(step);
  };

  const begin = () => {
    if (at === undefined || at === aim || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  const trip = travel(caret, root, LOW, { unfinished: () => at !== undefined && aim > at, begin });

  // It breaks elsewhere once the window is turned, and its letters are as wide as
  // they stay once the font is there.
  const measure = () => text.measure(caret);
  const resized = new ResizeObserver(measure);
  resized.observe(root);
  document.fonts.ready.then(measure);

  const stop = whenMoved(() => {
    // The page leaves it out on its way to somewhere else (layout/glide.ts).
    if (way.far !== null) return;
    const high = innerHeight;
    const { top, bottom, height } = root.getBoundingClientRect();
    // The page may end before the line is as high as it should be, and not every
    // browser scrolls to the last pixel of it.
    const rest = Math.max(0, document.documentElement.scrollHeight - high - scrollY - END);
    // And it may begin with the line in the window, where nothing is written
    // until somebody scrolls.
    const low = Math.min(high * LOW, top + scrollY);
    const up = Math.max(Math.min(high * HIGH - height / 2, low - high * LEAST), top - rest);
    if (!finger) aim = clamp((low - top) / Math.max(1, low - up)) * text.length;
    else if (top > high || !scrollY) aim = 0;
    else if (top < high * LOW || !rest) aim = text.length;
    // It is not caught in the act where nobody sees it, nor as the page opens.
    if (at === undefined || top > high || bottom < EDGE) {
      if (at === aim) return;
      at = aim;
      return draw;
    }
    if (frame || at === aim) return;
    last = performance.now() - 16;
    return () => step(last + 16);
  });

  return () => {
    stop();
    resized.disconnect();
    cancelAnimationFrame(frame);
    root.removeAttribute("data-writes");
    trip.leave();
    for (const sheet of sheets) sheet.removeAttribute("style");
    caret.remove();
    text.undo();
  };
}
