import { useEffect, useRef, type ReactNode } from "react";
import Line from "@/components/home/Line";
import { later, lessMotion } from "@/later.ts";

interface Props {
  name: "guess" | "interview" | "same" | "drawers" | "week" | "layers" | "shown" | "captcha" | "homework" | "longer" | "rounded" | "checked" | "traced";
  line: { before: string; wrong: string; right: string };
  // The page goes over to its other ground here (layout/turn.ts).
  turns?: boolean;
  children: ReactNode;
}

// A scene between two sections, for a reader outside the field: the caret says
// what it is about, and the scroll plays it while it stands still (follow.ts,
// Stage.css). What is in it is drawn with things everyone has at home. Without
// the script, or with reduced motion, it stands finished.
export default function Stage({ name, line, turns, children }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lessMotion()) return;
    return later(async () => {
      const { follow } = await import("@/components/home/follow.ts");
      return () => follow(root.current!);
    });
  }, []);

  return (
    <div ref={root} className={`stage stage--${name}`} data-turn={turns ? "" : undefined}>
      <div className="stage__view">
        <Line text={line} />
        <div className="stage__scene container">{children}</div>
      </div>
    </div>
  );
}
