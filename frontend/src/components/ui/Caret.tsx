import { useEffect, useRef } from "react";
import { later, lessMotion } from "@/later.ts";

// A stop of the page's one caret (travel.ts), at the end of what it stands in.
// The first of the home page is there from the start, for the opening film hands
// over to it; without the script, or with reduced motion, it is the only one.
export default function Caret({ first }: { first?: boolean }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (lessMotion()) return;
    return later(async () => {
      const { travel } = await import("@/components/ui/travel.ts");
      return () => travel(root.current!, root.current!.parentElement!, 0.86).leave;
    });
  }, []);

  return <span ref={root} className="caret" data-here={first ? "" : undefined} aria-hidden="true" />;
}
