import { useEffect, useRef } from "react";
import { later, lessMotion } from "@/later.ts";
import { useContent } from "@/useContent.ts";

// How the work goes, written on the whole window by the greeting's caret as the
// visitor scrolls (caret.ts). Without the script, or with reduced motion, it is
// the same four sentences, standing.
export default function Act() {
  const { guess, retry, test, cases, label } = useContent().words.act;
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (lessMotion()) return;
    return later(async () => {
      const { play } = await import("@/components/home/caret.ts");
      return () => play(root.current!);
    });
  }, []);

  return (
    <section ref={root} className="act" data-turn aria-label={label}>
      <div className="act__stage container">
        <p className="act__line">
          {guess.before} <span data-slip={guess.wrong}>{guess.right}</span>
        </p>
        <p className="act__line">
          {retry.before} <span data-pose="fall">{retry.fails}</span> {retry.then} <span data-wait="3">{retry.again[0]}</span>{" "}
          <span data-wait="7">{retry.again[1]}</span> <span data-wait="15">{retry.again[2]}</span>
        </p>
        <p className="act__line">
          {test.before} <span data-pose="break">{test.breaks}</span>
        </p>
        <p className="act__cases">{cases}</p>
      </div>
    </section>
  );
}
