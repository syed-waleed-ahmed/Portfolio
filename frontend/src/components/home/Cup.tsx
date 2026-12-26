import { useEffect, useRef } from "react";
import { clamp } from "@/components/ui/ease.ts";
import { whenMoved } from "@/components/ui/moved.ts";
import { lessMotion } from "@/later.ts";
import { useContent } from "@/useContent.ts";

const SIP = 5; // percent: a cup goes down in sips, not in a stream
const LANDS = 24; // pixels: how far down the window the dock brings the section, where the cup is still full

// What the site runs on. Beside a section's text it is as full as what is left
// to read; on a phone, where it stands over the text, it empties on its way up
// the window. What it says is a comment, like the others in the margin.
export default function Cup() {
  const { name, says } = useContent().words.cup;
  const cup = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (lessMotion()) return;
    const head = cup.current!.closest<HTMLElement>(".section__head")!;
    const section = head.parentElement!;
    let was = 100;
    return whenMoved(() => {
      const high = innerHeight;
      const { top, bottom } = section.getBoundingClientRect();
      const beside = getComputedStyle(head).position === "sticky";
      const way = beside ? bottom - top - high * 0.8 : (cup.current!.getBoundingClientRect().top - top) * 0.8;
      const read = (LANDS - top) / Math.max(1, way + LANDS);
      const left = Math.round(((1 - clamp(read)) * 100) / SIP) * SIP;
      if (left === was) return;
      was = left;
      return () => {
        cup.current!.style.setProperty("--left", `${left / 100}`);
        const line = says[Math.min(says.length - 1, Math.floor(((100 - left) / 100) * says.length))];
        note.current!.textContent = `${name}: ${left}%. ${line}`;
      };
    });
  }, [name, says]);

  return (
    <div ref={cup} className="cup" aria-hidden="true">
      <svg viewBox="0 0 120 112">
        <defs>
          <clipPath id="cup-inside">
            <path d="M20 40H88V84a14 14 0 0 1-14 14H34A14 14 0 0 1 20 84Z" />
          </clipPath>
        </defs>
        <g className="cup__steam">
          <path d="M38 30c-6-6 6-10 0-18" />
          <path d="M54 26c-6-6 6-12 0-20" />
          <path d="M70 30c-6-6 6-10 0-18" />
        </g>
        <g clipPath="url(#cup-inside)">
          <path className="cup__coffee" d="M-20 48q9-4 18 0t18 0 18 0 18 0 18 0 18 0 18 0V160H-20Z" />
        </g>
        <path className="cup__glass" d="M14 36H94V84a20 20 0 0 1-20 20H34A20 20 0 0 1 14 84Z M94 48h6a12 12 0 0 1 12 12v6a12 12 0 0 1-12 12h-6" />
      </svg>
      <p ref={note} className="aside">
        {`${name}: 100%. ${says[0]}`}
      </p>
    </div>
  );
}
