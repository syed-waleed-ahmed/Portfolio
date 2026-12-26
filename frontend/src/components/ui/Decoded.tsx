import { useEffect, useRef } from "react";

const SETTLE = 0.6; // seconds
const NOISE = "abcdefghijklmnopqrstuvwxyz0123456789{}[]()<>/=+*#";

// A heading that comes into view as noise and settles into its words from left
// to right, as the portrait and the lines do. The words are in the page
// throughout; without the script, or with reduced motion, they simply stand.
export default function Decoded({ children: text }: { children: string }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const span = root.current!;
    const heading = span.parentElement!;
    const letters = span.firstChild as Text;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let started = 0;

    const rest = () => {
      letters.data = text;
      heading.removeAttribute("aria-label");
      heading.style.height = "";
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
      // Its height holds, and it keeps its name for a screen reader.
      heading.style.height = `${heading.offsetHeight}px`;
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
