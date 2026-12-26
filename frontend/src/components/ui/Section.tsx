import type { ReactNode } from "react";
import Decoded from "@/components/ui/Decoded";
import { useContent } from "@/useContent.ts";

interface Props {
  id: "experience" | "work" | "about" | "contact";
  title: string;
  intro?: string;
  children: ReactNode;
}

// A home-page section. The page changes its ground as it comes up
// (components/layout/turn.ts). tabIndex -1 lets an in-page jump move focus here,
// as a native anchor jump would.
export default function Section({ id, title, intro, children }: Props) {
  const { asides } = useContent().words;
  return (
    <section id={id} className="section" data-turn aria-labelledby={`${id}-title`} tabIndex={-1}>
      <div className="container section__grid">
        <header className="section__head">
          <div>
            <h2 id={`${id}-title`} className="section__title">
              <Decoded>{title}</Decoded>
            </h2>
            <p className="aside">{asides[id]}</p>
          </div>
          {intro && <p className="section__intro">{intro}</p>}
        </header>
        <div className="section__body">{children}</div>
      </div>
    </section>
  );
}
