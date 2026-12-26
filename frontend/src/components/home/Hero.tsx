import { useState } from "react";
import Opening from "@/components/home/Opening";
import Portrait from "@/components/home/Portrait";
import type { Topic } from "@/components/home/tokenText.ts";
import Caret from "@/components/ui/Caret";
import { useContent } from "@/useContent.ts";

// The first screen says who this is and what the work is, and nothing else: the
// greeting gives the name and the role in one line, the claim the work. The
// practical facts and the resume stand together further down (Brief.tsx).
//
// The portrait is set in the words of the projects, and each part of the claim
// lights the words that are evidence for it (Portrait.tsx).
export default function Hero() {
  const { greeting, claim } = useContent().words.hero;
  const [pointed, setPointed] = useState<Topic>(0);
  const [toured, setToured] = useState<Topic>(0);
  const lit = pointed || toured;

  return (
    <section id="top" className="hero" aria-labelledby="hero-title" tabIndex={-1}>
      <Opening />
      <div className="container hero__grid">
        <div className="hero__copy">
          <h1 id="hero-title" className="hero__title">
            <span className="hero__greeting">
              {greeting}
              <Caret first />
            </span>{" "}
            {/* The space is not drawn (the heading is a grid), but it keeps
                the two apart in the heading's text. */}
            <span className="hero__claim">
              {claim.map(([text, topic]) =>
                topic ? (
                  <span
                    key={text}
                    className="hero__part"
                    data-lit={lit === topic || undefined}
                    onPointerEnter={() => setPointed(topic)}
                    onPointerLeave={() => setPointed(0)}
                  >
                    {text}
                  </span>
                ) : (
                  text
                )
              )}
            </span>
          </h1>
        </div>

        <Portrait pointed={pointed} onTour={setToured} />
      </div>
    </section>
  );
}
