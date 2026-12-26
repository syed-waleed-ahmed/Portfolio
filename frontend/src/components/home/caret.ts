// One caret goes through the whole home page. It leaves the greeting, writes
// how the work goes at the pace of the scroll, and lands as the first mark of
// the experience (play). After that it writes a line in the room between two
// sections, and waits behind its full stop (say). It takes back what it wrote
// wrong, and scrolling back unwrites everything.
//
// Nothing here runs by itself: each position of the page is one state of the
// writing, so it stands still when the visitor does.

const CASES = 92;
const CAUGHT = 57; // the block that turns out to be a failure
const REST = 14; // keystrokes the finished scene stays
const START = 0.45; // of the window's height: how far up the scene is as the writing starts
const LOW = 0.95; // where a line between two sections is as it is begun
const HIGH = 0.5; // and as it is finished

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const make = (name: string, text = "") => {
  const span = document.createElement("span");
  span.className = name;
  span.textContent = text;
  return span;
};

interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
}

// How the letters of a word that acts end up: tipped over one by one, or
// knocked out of line.
const POSES: Record<string, (i: number, count: number) => [turn: number, x: number, y: number]> = {
  fall: (i, count) => (i < count - 4 ? [0, 0, 0] : [(i - count + 5) * 9, 0.02 * (i - count + 5), 0.02 * (i - count + 5) ** 1.6]),
  break: (i) => [[-7, 5, -4, 9, -12, 6, -5, 8, -9][i % 9]!, [-0.03, 0, 0.02, 0.05][i % 4]!, [0.04, -0.06, 0.07, -0.03, 0.09][i % 5]!],
};

// Takes the sentences of a part of the page apart into letters, and shows as
// many keystrokes of them as it is asked to. For a screen reader every sentence
// stays whole.
function writing(part: HTMLElement) {
  const keys: { at: number; letter: HTMLElement; on: boolean }[] = [];
  const poses: { at: number; letters: HTMLElement[]; pose: (typeof POSES)[string]; on: boolean }[] = [];
  const originals: [HTMLElement, Node[]][] = [];
  let count = 0;
  let written = 0; // keys that have been pressed

  const press = (letter: HTMLElement, on = true, cost = 1) => keys.push({ at: (count += cost), letter, on });

  // A word never breaks in the middle, though each of its letters moves alone.
  const write = (word: string, into: HTMLElement, cost: number) => {
    const box = make("act__word");
    const letters = [...word].map((letter) => make("act__letter", letter));
    box.append(...letters);
    into.append(box);
    for (const letter of letters) press(letter, true, cost);
    return letters;
  };
  const writeAll = (text: string, into: HTMLElement, cost: number) =>
    text.split(/(\s+)/).flatMap((word) => {
      if (word.trim()) return write(word, into, cost);
      into.append(word);
      return [];
    });

  for (const line of part.querySelectorAll<HTMLElement>(".act__line, .act__cases")) {
    const parts = [...line.childNodes];
    originals.push([line, parts]);
    const cost = line.className === "act__line" ? 1 : 0.4;
    const drawn = make("act__drawn");
    drawn.ariaHidden = "true";
    for (const part of parts) {
      const { slip, wait, pose } = part instanceof HTMLElement ? part.dataset : {};
      const text = part.textContent!;
      if (slip) {
        const place = drawn.appendChild(make("act__slip"));
        const wrong = writeAll(slip, place.appendChild(make("act__guess")), cost);
        count += 7;
        for (const letter of wrong.reverse()) press(letter, false, 0.6);
        writeAll(text, place.appendChild(make("act__meant")), cost);
        continue;
      }
      for (const word of text.split(/(\s+)/)) {
        if (!word.trim()) {
          drawn.append(word);
          continue;
        }
        const letters = write(word, drawn, cost);
        if (pose) poses.push({ at: count + 3, letters, pose: POSES[pose]!, on: false });
        count += Number(wait ?? 0);
      }
    }
    count += 5;
    line.replaceChildren(make("visually-hidden", line.textContent!), drawn);
  }

  return {
    press,
    length: () => count,

    show(here: number) {
      const next = keys.findIndex(({ at }) => at > here);
      const upTo = next < 0 ? keys.length : next;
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
      for (const word of poses) {
        const on = here >= word.at;
        if (on === word.on) continue;
        word.on = on;
        word.letters.forEach((letter, i) => {
          const [turn, x, y] = word.pose(i, word.letters.length);
          const pose = `translate(${x}em, ${y}em) rotate(${turn}deg)`;
          letter.style.transform = on ? pose : "";
          letter.animate(
            { transform: on ? ["none", pose] : [pose, "none"] },
            { duration: 380, delay: i * 25, easing: "cubic-bezier(0.3, 1.9, 0.5, 1)", fill: "backwards" }
          );
        });
      }
    },

    // Beside the last letter, where it stands and not where it is falling from,
    // as the part of the page around it counts.
    caret(): Place {
      const last = keys[written - 1];
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = (last ?? keys[0]!).letter;
      return { x: offsetLeft + (last?.on ? offsetWidth : 0), y: offsetTop + offsetHeight * 0.12, w: offsetHeight * 0.42, h: offsetHeight * 0.76 };
    },

    undo() {
      for (const [line, parts] of originals) line.replaceChildren(...parts);
    },
  };
}

// Puts a caret on its way from one place to another, drawn out while it flies.
function fly(caret: HTMLElement, from: Place, to: Place, t: number) {
  const at = (side: keyof Place) => from[side] + (to[side] - from[side]) * t;
  const pull = Math.sin(Math.PI * t);
  const tall = at("h") * (1 + 0.9 * pull);
  caret.style.transform = `translate(${at("x")}px, ${at("y") - (tall - at("h")) / 2}px)`;
  caret.style.width = `${at("w") * (1 - 0.3 * pull)}px`;
  caret.style.height = `${tall}px`;
}

// Draws at most once a frame, whenever the page has moved or changed its size.
function whenMoved(draw: () => void) {
  let frame = 0;
  const wake = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  };
  const resized = new ResizeObserver(wake);
  resized.observe(document.body);
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", wake);
  draw();
  return () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    removeEventListener("scroll", wake);
    removeEventListener("resize", wake);
  };
}

export function play(root: HTMLElement) {
  const stage = root.firstElementChild as HTMLElement;
  const greeting = document.querySelector<HTMLElement>(".hero__caret")!;
  const landing = document.querySelector<HTMLElement>(".role")!;
  const text = writing(stage);

  const cases = make("act__blocks");
  cases.ariaHidden = "true";
  for (let i = 0; i < CASES; i++) {
    const block = cases.appendChild(make("act__letter"));
    text.press(block, true, 0.3);
    if (i === CAUGHT) block.dataset.caught = "";
  }
  stage.append(cases);
  const caret = root.appendChild(make("act__caret"));
  const blocks = [...cases.children] as HTMLElement[];
  const all = text.length() + REST;

  const stop = whenMoved(() => {
    const high = innerHeight;
    const { top, bottom, height } = root.getBoundingClientRect();
    const start = high * START;
    const come = smooth(clamp((high - top) / (high - start)));
    const gone = clamp((high - bottom) / (high * 0.6));
    text.show(clamp((start - top) / (start + height - high)) * all);

    // The blocks fall as the page goes on, and are gone before they are over
    // anything that is read.
    cases.style.opacity = `${1 - clamp(gone * 2.2 - 0.6)}`;
    blocks.forEach((block, i) => {
      const chance = ((i * 7919) % 101) / 101;
      const fall = Math.max(0, gone * 1.6 - chance * 0.6) ** 2;
      block.style.transform = fall ? `translateY(${fall * high * 0.5}px) rotate(${fall * (chance - 0.5) * 500}deg)` : "";
    });

    const around = stage.getBoundingClientRect();
    const word = text.caret();
    word.x += around.left;
    word.y += around.top;
    if (come < 1) {
      const box = greeting.getBoundingClientRect();
      fly(caret, { x: box.left, y: box.top, w: box.width, h: box.height }, word, come);
    } else {
      const mark = getComputedStyle(landing, "::before");
      const [w, h] = [parseFloat(mark.width), parseFloat(mark.height)];
      const x = landing.offsetParent!.getBoundingClientRect().left + parseFloat(mark.left);
      fly(caret, word, { x, y: landing.getBoundingClientRect().top + parseFloat(mark.marginTop), w, h }, smooth(gone));
    }
    caret.toggleAttribute("data-on", come > 0 && gone < 1);
    greeting.style.visibility = come > 0 ? "hidden" : "";
    landing.toggleAttribute("data-awaits", gone < 1);
  });

  return () => {
    stop();
    greeting.style.visibility = "";
    landing.removeAttribute("data-awaits");
    caret.remove();
    cases.remove();
    text.undo();
  };
}

// One line, begun as it comes up the window and finished half way.
export function say(root: HTMLElement) {
  const text = writing(root);
  const caret = root.appendChild(make("act__caret act__caret--line"));
  const sheets = [...root.querySelectorAll<HTMLElement>("[data-rises]")];

  const stop = whenMoved(() => {
    const high = innerHeight;
    const { top, height } = root.getBoundingClientRect();
    // The page may end before the line is as high as it should be.
    const rest = document.documentElement.scrollHeight - high - scrollY;
    const [low, up] = [high * LOW, Math.max(high * HIGH - height / 2, top - rest)];
    const here = clamp((low - top) / (low - up));
    text.show(here * (text.length() + 2));
    // One sheet after the other, each from further round than it will lie.
    sheets.forEach((sheet, i) => {
      const risen = smooth(clamp(here * 1.8 - 0.55 - i * 0.25));
      sheet.style.translate = risen < 1 ? `0 ${(1 - risen) * 45}%` : "";
      sheet.style.rotate = risen < 1 ? `${(1 - risen) * (i ? -12 : 12)}deg` : "";
      sheet.style.opacity = risen < 1 ? `${clamp(risen * 3)}` : "";
    });
    const place = text.caret();
    fly(caret, place, place, 0);
    caret.toggleAttribute("data-on", here > 0);
    caret.toggleAttribute("data-rests", here === 1);
  });

  return () => {
    stop();
    for (const sheet of sheets) sheet.removeAttribute("style");
    caret.remove();
    text.undo();
  };
}
