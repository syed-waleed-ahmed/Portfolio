import { OPENS } from "@/components/home/handover.ts";
import { part, smooth } from "@/components/ui/ease.ts";
import { colourOf } from "@/components/ui/gl.ts";

// The opening film (Opening.tsx). Everything up to the moment the caret opens
// follows from the time alone, so any moment can be shown.

// Seconds.
const LANDS = 0.42; // the caret is down (Opening.css)
const POURS = 0.42; // the coffee leaves the top of the window
const FALLS = 0.48; // for a name, from there to the rim of the cup
const EVERY = 0.08; // and until the next one
const FILLS = [POURS + FALLS, 1.5] as const;
const WRITES = 1.1;
const KEY = 0.034; // for a letter
const WARNS = 0.18; // after the line
const READS = 0.95;
const WIPES = 0.72;
const DRAINS = 0.35; // before that nothing more is poured
const ALONE = 0.16; // the caret, with nothing left to say
const TALL = 0.35; // how much of the opening goes by until it is as high as the window

// What is poured, by the name it has at the bar.
const COFFEES = [
  "espresso",
  "cappuccino",
  "macchiato",
  "cortado",
  "ristretto",
  "marocchino",
  "lungo",
  "corretto",
  "americano",
  "doppio",
  "shakerato",
  "moka",
  "latte macchiato",
  "ginseng",
  "leccese",
  "affogato",
];

// What runs over, in lines of the cup and seconds.
const DROP = 0.013; // between two letters that run over
const RUNS = 9; // how fast they set out
const PULL = 230; // gravity
const SHAKES = 0.5; // degrees

const chance = (i: number, k: number) => {
  const t = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return t - Math.floor(t);
};

export function brew(film: HTMLElement) {
  const caret = film.querySelector<HTMLElement>(".opening__caret")!;
  const says = caret.parentElement!;
  const letters = [...film.querySelectorAll<HTMLElement>(".opening__words > i")];
  const warns = film.querySelector<HTMLElement>(".opening__warns")!;
  const cup = film.querySelector<HTMLElement>(".opening__cup")!;
  const rows = [...cup.children].reverse() as HTMLElement[];
  const coffee = rows.flatMap((row) => row.querySelector("b") ?? []);
  const canvas = film.querySelector<HTMLCanvasElement>(".opening__spill")!;
  const pen = canvas.getContext("2d")!;

  // Where the caret stands behind each letter, from where it begins.
  const places = [0, ...letters.map((letter) => letter.offsetLeft + letter.offsetWidth - caret.offsetLeft)];

  const said = WRITES + letters.length * KEY;
  const wipes = said + READS;
  const bare = wipes + WIPES;
  const stops = wipes - DRAINS;
  // From the middle of the caret, where it begins, to the middle of the window.
  const begins = caret.offsetLeft + caret.offsetWidth / 2;
  const aside = says.offsetWidth / 2 - begins;
  const typedAt = (now: number) => Math.max(0, Math.min(letters.length, Math.floor((now - WRITES) / KEY)));
  let written = 0;

  // The cup as it stands once it has landed: its animation moves it, not its place.
  const frame = film.getBoundingClientRect();
  const set = cup.offsetParent!.getBoundingClientRect();
  const { fontFamily, fontSize, fontWeight } = getComputedStyle(cup);
  const high = cup.offsetHeight / rows.length;
  const wide = cup.offsetWidth / rows.at(-1)!.textContent!.length;
  const left = set.left - frame.left + cup.offsetLeft;
  const top = set.top - frame.top + cup.offsetTop;
  const walls = [left, left + 18 * wide] as const;
  const words = COFFEES.join("").replace(" ", "");
  const above = frame.height / 2 - (set.top - frame.top + says.offsetTop + caret.offsetTop + caret.offsetHeight / 2);
  const line = letters.map((letter) => {
    const { left, right, top, height } = letter.getBoundingClientRect();
    return { left: left - frame.left, right: right - frame.left, top: top - frame.top + height * 0.2, empty: !letter.textContent!.trim() };
  });

  const scale = Math.min(2, devicePixelRatio);
  canvas.width = frame.width * scale;
  canvas.height = frame.height * scale;
  pen.font = `${fontWeight} ${parseFloat(fontSize) * scale}px ${fontFamily}`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = `rgb(${colourOf(film, "--color-accent").map((part) => part * 255)})`;
  const write = (text: string, x: number, y: number, turn = 0) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    pen.setTransform(cos, sin, -sin, cos, x * scale, y * scale);
    pen.fillText(text, 0, 0);
  };
  const put = (i: number, x: number, y: number, turn = 0) => write(words[i % words.length]!, x, y, turn);

  // A name is slow as it comes into the window, and can be read. The next one
  // waits until there is a line between them, which takes longer in a low window.
  const depth = top + high;
  const fallen = (part: number) => depth * (0.4 * part + 0.6 * part * part);
  const apart = (Math.sqrt(0.16 + (2.4 * 1.15 * high) / depth) - 0.4) / 1.2;
  const every = Math.max(EVERY, apart * FALLS);

  // What runs over, letter by letter: over the rim, down the side of the cup, and
  // off the line under it, as far as that is written by then.
  const drops = Array.from({ length: Math.floor((stops - FILLS[1]) / DROP) }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const x = walls[i % 2]! + side * wide * (0.45 + 1.7 * chance(i, 1) ** 2);
    const from = FILLS[1] + i * DROP;
    const y = top - high * 0.2;
    const under = line.findIndex((one) => !one.empty && x > one.left && x < one.right);
    const deep = under < 0 ? Infinity : (line[under]!.top - y) / high;
    const falls = (Math.sqrt(RUNS * RUNS + 2 * PULL * deep) - RUNS) / PULL;
    const lands = typedAt(from + falls) > under ? falls : Infinity;
    return { i, side, x, y, from, lands, deep, up: 14 + 22 * chance(i, 2), out: side * (4 + 34 * chance(i, 3)) - 6 * side, turns: 9 * (chance(i, 4) - 0.5) };
  });

  const spill = (now: number) => {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    if (now < POURS || now > bare) return;
    pen.globalAlpha = 1 - part(now, wipes, wipes + WIPES / 2);
    // One name after the other, down to what is in the cup already.
    const full = part(now, ...FILLS);
    const surface = top + high * (coffee.length + 0.2) * (1 - full) - high * 0.4 * full;
    for (let k = 0, from = POURS; from < Math.min(now, stops); from = POURS + ++k * every) {
      const y = fallen((now - from) / FALLS) - high;
      if (y < surface) write(COFFEES[k % COFFEES.length]!, left + 9 * wide, y);
    }
    if (now < FILLS[1]) return;
    // It stands over the rim and goes to both sides.
    if (now < wipes)
      for (let k = 0; k < 16; k++) {
        const far = (k / 16 + ((now * 0.9) % (1 / 8))) * 2 - 1;
        const out = Math.sign(far) * Math.abs(far) ** 0.9;
        put(k, left + (9 + 8.4 * out) * wide, top - high * (0.25 + 0.55 * (1 - far * far)) * part(now, FILLS[1], FILLS[1] + 0.15));
      }
    for (const { i, side, x, y, from, lands, deep, up, out, turns } of drops) {
      const t = now - from;
      if (t < 0) break;
      if (t < lands) put(i, x - side * wide * 1.2 * (1 - part(t, 0, 0.07)), y + high * (RUNS * t + (PULL * t * t) / 2));
      else {
        const u = t - lands;
        put(i, x + high * out * u, y + high * (deep - up * u + (PULL * u * u) / 2), turns * u);
      }
    }
    pen.globalAlpha = 1;
  };

  return {
    bare,
    opens: bare + ALONE,
    over: bare + ALONE + OPENS,

    // How far it is before the script has come: both fall without it.
    fallen: () => Math.min(LANDS, Number(caret.getAnimations()[0]?.currentTime ?? LANDS * 1000) / 1000),

    show(now: number) {
      const wiped = part(now, wipes, bare);
      const upTo = wiped ? Math.ceil(letters.length * (1 - wiped)) : typedAt(now);
      for (; written < upTo; written++) {
        const letter = letters[written]!;
        letter.toggleAttribute("data-on", true);
        letter.animate({ transform: ["translateY(-0.4em) rotate(10deg)", "none"] }, { duration: 220, easing: "cubic-bezier(0.3, 1.7, 0.5, 1)" });
      }
      while (written > upTo) letters[--written]!.toggleAttribute("data-on", false);
      // It draws what is left of the line to the middle as it takes it away, and is
      // there itself at the end.
      const left = letters.length * (1 - wiped);
      const back = wiped ? places[written]! - (places[written]! - (places[written - 1] ?? 0)) * (written - left) : places[written]!;
      caret.style.transform = `translateX(${back}px)`;
      says.style.translate = wiped ? `${aside * smooth(wiped)}px ${above * smooth(part(wiped, 0.4, 1))}px` : "";
      caret.toggleAttribute("data-rests", !wiped && (now < WRITES || upTo === letters.length));
      warns.toggleAttribute("data-on", now > said + WARNS && !wiped);

      // It is filled from the foot up, shakes once there is too much in it, and
      // goes from the rim down, before the caret comes up to where it stood.
      const filled = Math.floor(Math.min(part(now, ...FILLS), 1 - wiped * 2.2) * coffee.length + 0.01);
      coffee.forEach((one, i) => one.toggleAttribute("data-on", i < filled));
      rows.forEach((row, i) => row.toggleAttribute("data-gone", i >= rows.length * (1.2 - 2 * wiped)));
      cup.style.rotate = now > FILLS[1] && now < stops ? `${(SHAKES * Math.sin(now * 61)).toFixed(2)}deg` : "";
      spill(now);
    },

    // First as high as the window, then as wide: the two halves of the cover go
    // apart, and the page grows between them.
    open() {
      const { left, top, width, height } = caret.getBoundingClientRect();
      const [x, y] = [Math.round(left + width / 2), top + height / 2];
      film.style.setProperty("--x", `${x}px`);
      canvas.remove();
      const [whole, tall] = [OPENS * 1000, OPENS * 1000 * TALL];
      const apart = { duration: whole - tall, delay: tall * 0.85, easing: "cubic-bezier(0.7, 0, 0.2, 1)", fill: "both" } as const;
      const [here, there] = film.querySelectorAll(".opening__half");
      const fades = { opacity: [1, 1, 0], offset: [0, 0.25, 0.8] };
      const grows = caret.animate(
        { transform: ["none", `scaleY(${(2.1 * Math.max(y, innerHeight - y)) / height})`] },
        { duration: tall, easing: "cubic-bezier(0.6, 0, 0.3, 1)", fill: "both" }
      );
      grows.onfinish = () => (film.dataset.opens = "");
      caret.animate({ opacity: [1, 0] }, { duration: 120, delay: tall * 1.25, fill: "both" });
      film.querySelector(".opening__glow")!.animate(fades, apart);
      here!.animate({ translate: ["0", `${-x - width}px`] }, apart);
      there!.animate({ translate: ["0", `${innerWidth - x + width}px`] }, apart);
      const page = document.querySelector(".hero__grid");
      const from = page?.getBoundingClientRect();
      const origin = `${x - (from?.left ?? 0)}px ${y - (from?.top ?? 0)}px`;
      page?.animate({ transform: ["scale(0.8)", "none"], transformOrigin: [origin, origin] }, { duration: whole, easing: "cubic-bezier(0.3, 0, 0.1, 1)" });
    },
  };
}
