import { useEffect, useRef } from "react";
import { lessMotion } from "@/later.ts";

const SETTLE = 0.6; // seconds
const NOISE = "abcdefghijklmnopqrstuvwxyz0123456789{}[]()<>/=+*#";

// A heading that comes into view as noise and settles into its words from left
// to right, as the portrait settles out of its own. The words are in the page
// throughout; without the script, or with reduced motion, they simply stand.
export default function Decoded({ children: text }: { children: string }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (lessMotion()) return;
    const span = root.current!;
    const heading = span.parentElement!;
    const letters = span.firstChild as Text;
    const caret = span.nextElementSibling as HTMLElement | null;
    let frame = 0;
    let started = 0;

    const rest = () => {
      letters.data = text;
      heading.removeAttribute("aria-label");
      heading.style.height = heading.style.whiteSpace = heading.style.position = "";
      caret?.removeAttribute("style");
    };
    const draw = (now: number) => {
      started ||= now;
      const settled = ((now - started) / 1000 / SETTLE) * text.length;
      if (settled >= text.length) return rest();
      const beat = Math.floor(now / 50);
      letters.data = [...text].map((letter, i) => (i < settled || letter === " " ? letter : NOISE[(i * 31 + beat * 17) % NOISE.length])).join("");
      frame = requestAnimationFrame(draw);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return;
      watcher.disconnect();
      // Its height holds, and it keeps its name for a screen reader. The noise
      // is wider than the words: on a line of its own it would fall onto what is
      // under the heading. The caret stands where it will stand behind them, and
      // is not pushed about by it.
      heading.style.position = "relative";
      if (caret) {
        const [left, top] = [caret.offsetLeft, caret.offsetTop];
        Object.assign(caret.style, { position: "absolute", left: `${left}px`, top: `${top}px`, margin: "0" });
      }
      heading.style.height = `${heading.offsetHeight}px`;
      if (span.getClientRects().length === 1) heading.style.whiteSpace = "nowrap";
      heading.setAttribute("aria-label", text);
      frame = requestAnimationFrame(draw);
    });
    watcher.observe(span);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
      rest();
    };
  }, [text]);

  return <span ref={root}>{text}</span>;
}
