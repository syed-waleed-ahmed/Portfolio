import { clamp, smooth } from "@/components/ui/ease.ts";
import { END, whenMoved } from "@/components/ui/moved.ts";
import { travel } from "@/components/ui/travel.ts";

// The caret writes a line in the room between two sections, at the pace of the
// scroll, and waits behind its full stop until there is somewhere else to go
// (ui/travel.ts). It takes back what it wrote wrong, and scrolling back unwrites
// everything.
//
// Each position of the page is one state of the writing, so it stands still when
// the visitor does. But nobody reads as fast as a finger throws a page: it goes
// to that state at the speed of a hand on the keys, and the wheel waits for it
// (layout/pace.ts).

const LOW = 0.95; // of the window's height: where a line is as it is begun
const HIGH = 0.5; // and as it is finished
const LEAST = 0.2; // windows from the one to the other
const DOUBT = 7; // keystrokes before it takes back what it wrote
const HAND = 50; // keystrokes a second, at most
const BACK = 4; // times as fast as that it is all unwritten again

const make = (name: string, text = "") => {
  const span = document.createElement("span");
  span.className = name;
  span.textContent = text;
  return span;
};

// Takes a line apart into letters, and shows as many keystrokes of it as it is
// asked to. For a screen reader the line stays whole.
function writing(line: HTMLElement) {
  const keys: { at: number; letter: HTMLElement; on: boolean }[] = [];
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

  return {
    length: count + 7,

    // The caret stands beside the last letter, where that stands and not where it
    // is falling from.
    show(here: number, caret: HTMLElement) {
      const next = keys.findIndex(({ at }) => at > here);
      const upTo = next < 0 ? keys.length : next;
      const few = Math.abs(upTo - written) < 14;
      const last = keys[upTo - 1];
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = (last ?? keys[0]!).letter;
      caret.style.left = `${offsetLeft + (last?.on ? offsetWidth * 1.06 : 0)}px`;
      caret.style.top = `${offsetTop + offsetHeight * 0.12}px`;
      caret.style.width = `${offsetHeight * 0.42}px`;
      caret.style.height = `${offsetHeight * 0.76}px`;
      while (written < upTo) {
        const { letter, on } = keys[written++]!;
        letter.toggleAttribute("data-on", on);
        if (on && few) letter.animate({ transform: ["translateY(-0.4em) rotate(10deg)", "none"] }, { duration: 260, easing: "cubic-bezier(0.3, 1.7, 0.5, 1)" });
      }
      while (written > upTo) {
        const { letter, on } = keys[--written]!;
        letter.toggleAttribute("data-on", !on);
      }
    },

    undo: () => line.replaceChildren(...original),
  };
}

// The line of Line.tsx, begun as it comes up the window and finished half way.
export function say(root: HTMLElement) {
  const text = writing(root.querySelector<HTMLElement>(".line__text")!);
  const caret = root.appendChild(make("caret caret--writes"));
  const sheets = [...root.querySelectorAll<HTMLElement>("[data-rises]")];

  const leave = travel(caret, root, LOW);
  let aim = 0; // keystrokes it should be at, where the page is
  let at: number | undefined; // and is at
  let last = 0;
  let frame = 0;
  let wide = 0; // the line, when its caret was last put in its place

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
    // Nothing is written before the caret has come down to write it.
    const waits = aim > at! && !("here" in caret.dataset) && document.querySelector(".caret--falls");
    if (!waits) at = Math.min(at! + HAND * passed, Math.max(at! - HAND * BACK * passed, aim));
    draw();
    frame = at === aim ? 0 : requestAnimationFrame(step);
  };

  const stop = whenMoved(() => {
    const high = innerHeight;
    const { top, bottom, height, width } = root.getBoundingClientRect();
    // The page may end before the line is as high as it should be, and not every
    // browser scrolls to the last pixel of it.
    const rest = Math.max(0, document.documentElement.scrollHeight - high - scrollY - END);
    // And it may begin with the line in the window, where nothing is written
    // until somebody scrolls.
    const low = Math.min(high * LOW, top + scrollY);
    const up = Math.max(Math.min(high * HIGH - height / 2, low - high * LEAST), top - rest);
    aim = clamp((low - top) / Math.max(1, low - up)) * text.length;
    // It is not caught in the act where nobody sees it, nor as the page opens.
    if (at === undefined || top > high || bottom < 0) {
      if (at === aim && wide === width) return;
      [at, wide] = [aim, width];
      return draw;
    }
    if (frame || (at === aim && wide === width)) return;
    wide = width;
    last = performance.now() - 16;
    return () => step(last + 16);
  });

  return () => {
    stop();
    cancelAnimationFrame(frame);
    root.removeAttribute("data-writes");
    leave();
    for (const sheet of sheets) sheet.removeAttribute("style");
    caret.remove();
    text.undo();
  };
}
