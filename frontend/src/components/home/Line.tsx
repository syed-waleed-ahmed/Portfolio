import { useEffect, useRef, type ReactNode } from "react";
import { later, lessMotion } from "@/later.ts";

interface Props {
  // What stands, and what the caret writes first and takes back.
  text: { before: string; wrong: string; right: string };
  // What the line is about, where it is more than a line (Brief.tsx).
  children?: ReactNode;
}

// A line as large as those after the hero, in the room between two sections.
// The caret writes it as the page is scrolled (caret.ts); without the script,
// or with reduced motion, it stands.
export default function Line({ text, children }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lessMotion()) return;
    return later(async () => {
      const { say } = await import("@/components/home/caret.ts");
      return () => say(root.current!);
    });
  }, []);

  return (
    <div ref={root} className={children ? "line line--brief container" : "line container"} data-turn={children ? "" : undefined}>
      <p className="act__line">
        {text.before} <span data-slip={text.wrong}>{text.right}</span>
      </p>
      {children}
    </div>
  );
}
