import { OPENS } from "@/components/home/handover.ts";
import { part } from "@/components/ui/ease.ts";

// The opening film (Opening.tsx). Everything up to the moment the caret opens
// follows from the time alone, so any moment can be shown.

// Seconds.
const LANDS = 0.42; // the caret is down (Opening.css)
const KEY = 0.036; // for a letter
const THINKS = 0.42; // before the second line, which is the joke
const CUP = 0.3; // the cup is there before it is written
const POURS = 0.8;
const READS = 0.85;
const WIPES = 0.011; // for a letter
const ALONE = 0.22; // the caret, with nothing left to say
const TALL = 0.35; // how much of the opening goes by until it is as high as the window

export function brew(film: HTMLElement) {
  const caret = film.querySelector<HTMLElement>(".opening__caret")!;
  const [first, second] = [...film.querySelectorAll(".opening__words > span:not(.opening__caret)")].map((line) => [...line.querySelectorAll("i")]) as [
    HTMLElement[],
    HTMLElement[],
  ];
  const letters = [...first, ...second];
  const rows = [...film.querySelectorAll<HTMLElement>(".opening__cup > :not(.opening__pour)")];
  const steam = rows.filter((row) => !/[|\\`]/.test(row.textContent!));
  const cup = rows.filter((row) => !steam.includes(row)).reverse();
  const coffee = cup.flatMap((row) => row.querySelector("b") ?? []);

  // Where the caret stands behind each letter, from where it begins.
  const places = [[0, 0], ...letters.map((letter) => [letter.offsetLeft + letter.offsetWidth - caret.offsetLeft, letter.offsetTop - first[0]!.offsetTop])];

  const joke = LANDS + first.length * KEY + THINKS;
  const said = joke + second.length * KEY;
  const wipes = said + READS;
  const bare = wipes + letters.length * WIPES;
  let written = 0;

  const light = (parts: HTMLElement[], many: number) => parts.forEach((one, i) => one.toggleAttribute("data-on", i < many));

  return {
    bare,
    opens: bare + ALONE,
    over: bare + ALONE + OPENS,

    // How far it is before the script has come: the caret falls without it.
    fallen: () => Math.min(LANDS, Number(caret.getAnimations()[0]?.currentTime ?? LANDS * 1000) / 1000),

    show(now: number) {
      const wiped = part(now, wipes, bare);
      const typed =
        now < joke ? Math.min(first.length, Math.floor((now - LANDS) / KEY)) : first.length + Math.min(second.length, Math.floor((now - joke) / KEY) + 1);
      const upTo = Math.max(0, wiped ? Math.round(letters.length * (1 - wiped)) : typed);
      for (; written < upTo; written++) {
        const letter = letters[written]!;
        letter.toggleAttribute("data-on", true);
        letter.animate({ transform: ["translateY(-0.4em) rotate(10deg)", "none"] }, { duration: 220, easing: "cubic-bezier(0.3, 1.7, 0.5, 1)" });
      }
      while (written > upTo) letters[--written]!.toggleAttribute("data-on", false);
      const [x, y] = places[written]!;
      caret.style.transform = `translate(${x}px, ${y}px)`;
      caret.toggleAttribute("data-rests", !wiped && (now < LANDS || (upTo === first.length && now < joke) || upTo === letters.length));

      // The cup is built from the foot up and filled, then it is drunk, and
      // goes the way it came.
      const poured = part(now, joke, joke + POURS);
      light(cup, Math.ceil(Math.min(part(now, joke - CUP, joke - CUP + 0.2), part(1 - wiped, 0, 0.35)) * cup.length));
      light(coffee, Math.floor(Math.min(part(poured, 0.2, 0.9), part(1 - wiped, 0.3, 0.9)) * coffee.length + 0.01));
      light(steam, poured === 1 && !wiped ? steam.length : 0);
      film.toggleAttribute("data-pours", poured > 0);
    },

    // First as high as the window, then as wide: the two halves of the cover go
    // apart, and the page grows between them.
    open() {
      const { left, top, width, height } = caret.getBoundingClientRect();
      const [x, y] = [Math.round(left + width / 2), top + height / 2];
      film.style.setProperty("--x", `${x}px`);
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
