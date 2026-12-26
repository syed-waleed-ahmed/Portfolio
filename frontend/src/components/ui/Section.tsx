import type { ReactNode } from "react";
import Caret from "@/components/ui/Caret";
import Decoded from "@/components/ui/Decoded";

interface Props {
  id: string;
  title: string;
  // What a programmer would leave in the margin of it.
  aside: string;
  intro?: string;
  // Over all of it, and where a link to the section leads.
  opens?: ReactNode;
  // Under the title: beside the text on a wide screen, over it on a phone.
  beside?: ReactNode;
  children: ReactNode;
}

// A section of the home page or of a case study. The page changes its ground as
// it comes up (components/layout/turn.ts). tabIndex -1 lets an in-page jump move
// focus here, as a native anchor jump would.
export default function Section({ id, title, aside, intro, opens, beside, children }: Props) {
  return (
    <section id={id} className="section" data-turn aria-labelledby={`${id}-title`} tabIndex={-1}>
      {opens}
      <div className="container section__grid">
        <header className="section__head">
          <div>
            <h2 id={`${id}-title`} className="section__title">
              <Decoded>{title}</Decoded>
              {/* Before the form it stays at the line that says whose turn it is. */}
              {id !== "contact" && <Caret />}
            </h2>
            <p className="aside">{aside}</p>
          </div>
          {intro && <p className="section__intro">{intro}</p>}
          {beside}
        </header>
        <div className="section__body">{children}</div>
      </div>
    </section>
  );
}
