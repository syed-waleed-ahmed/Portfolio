import { useEffect, useRef } from "react";
import Line from "@/components/home/Line";
import { later, lessMotion } from "@/later.ts";
import type { Route } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

// The end of a page, so that nobody looks for more of it. The caret writes the
// last line and, having fallen from one part to the next all the way down, tries
// once more. There is nowhere left to fall: the net throws it back, and the line
// jumps as it lands (respect.ts). Without the script, or with reduced motion, the
// line stands. The 404 page has nothing that could have been read, and the net alone.
export default function Ending({ kind }: { kind: Route["kind"] }) {
  const root = useRef<HTMLDivElement>(null);
  const { endings } = useContent().words;
  const text = kind !== "not-found" && endings[kind];

  useEffect(() => {
    if (!root.current!.querySelector(".line") || lessMotion()) return;
    return later(async () => {
      const { respect } = await import("@/components/home/respect.ts");
      return () => respect(root.current!);
    });
  }, []);

  return (
    <div ref={root} className="ending">
      {text && <Line text={text} />}
      <svg className="ending__net container" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4H100" />
      </svg>
    </div>
  );
}
