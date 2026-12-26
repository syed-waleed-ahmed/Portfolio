import { useEffect, useRef } from "react";
import Line from "@/components/home/Line";
import { later, lessMotion } from "@/later.ts";
import { useContent } from "@/useContent.ts";

// The end of the home page. The first line of every program, said the other way
// round, falls onto its last line letter by letter; and the caret, which has
// fallen from one section to the next all the way down, tries once more. There
// is nowhere left to fall (land.ts). Without the script, or with reduced
// motion, all of it stands.
export default function Goodbye() {
  const { said, line } = useContent().words.goodbye;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lessMotion()) return;
    return later(async () => {
      const { land } = await import("@/components/home/land.ts");
      return () => land(root.current!);
    });
  }, []);

  return (
    <div ref={root} className="goodbye">
      <div className="container">
        <p className="visually-hidden">{said.join(" ")}</p>
        <p className="goodbye__words" aria-hidden="true">
          {said.map((word) => (
            <span key={word}>
              {[...word].map((letter, i) => (
                <b key={i}>{letter}</b>
              ))}
            </span>
          ))}
        </p>
      </div>
      <Line text={line} />
      <svg className="goodbye__net container" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4H100" />
      </svg>
    </div>
  );
}
