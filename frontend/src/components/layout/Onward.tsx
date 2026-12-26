import { useEffect, useState } from "react";
import { LuArrowRight } from "react-icons/lu";
import { whenMoved } from "@/components/ui/moved.ts";
import { caseStudyPath } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

const EYES = 0.5; // how far down the window a reader is taken to look

// The way on from the project that is being read, as a pane of the dock: it comes
// with the first project, changes its name with each, and goes with the last. A
// project's own name leads to the same page (home/Work.tsx), which is the way
// there without the script.
export default function Onward() {
  const { locale, projects, words } = useContent();
  const [here, setHere] = useState({ at: 0, on: false, left: false });

  useEffect(() => {
    const cards = [...document.querySelectorAll(".project")];
    let was = -1;
    return whenMoved(() => {
      const eyes = innerHeight * EYES;
      const past = (cards.at(-1)?.getBoundingClientRect().bottom ?? 0) < eyes;
      const at = past ? -1 : cards.findLastIndex((card) => card.getBoundingClientRect().top < eyes);
      if (at === was) return;
      was = at;
      // On its way out it keeps the name it had.
      return () => setHere((last) => ({ at: at < 0 ? last.at : at, on: at >= 0, left: at < 0 && (last.on || last.left) }));
    });
  }, []);

  const { slug, title } = projects[here.at]!;
  return (
    <a className="dock__on glass" href={caseStudyPath(slug, locale)} data-on={here.on || undefined} data-left={here.left || undefined}>
      <span key={slug}>
        <small>{words.work.caseStudy}</small> {title}
      </span>
      <LuArrowRight aria-hidden="true" />
    </a>
  );
}
