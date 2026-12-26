import { useEffect, useRef, useState } from "react";
import { later, lessMotion } from "@/later.ts";

interface Props {
  before: string;
  word: string;
  comment: string;
}

// Two lines as large as the window takes and a comment under them, found in a
// wall of code (wall.ts). Where it cannot be drawn, or with reduced motion, the
// words stand there as text.
export default function CodeWall({ before, word, comment }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (lessMotion()) return;
    return later(async () => {
      const [{ discover }] = await Promise.all([import("@/components/ui/discover.ts"), document.fonts.load("800 40px 'Hanken Grotesk'")]);
      return () => discover(root.current!, picture.current!, { before, word, comment: `// ${comment}` }, setLive);
    });
  }, [before, word, comment]);

  return (
    <div ref={root} className="wall" data-live={live || undefined}>
      <canvas ref={picture} aria-hidden="true" />
      <div className="container">
        <p className="wall__words">
          {before} <span>{word}</span>
        </p>
        <p className="aside">{comment}</p>
      </div>
    </div>
  );
}
