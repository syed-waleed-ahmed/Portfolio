import Stage from "@/components/home/Stage";
import Film from "@/components/ui/Film";
import type { Cut } from "@/components/ui/play.ts";
import type { Content } from "@/content/en.ts";
import { useContent } from "@/useContent.ts";

export type Shows = keyof Content["words"]["films"];

// How each film (assets/films) is cut to its steps: a step lasts as long as
// what it says. Set by eye.
const CUTS: Record<Shows, Cut & { wide?: boolean }> = {
  remindrai: { beats: [0, 22, 40, 70, 111], near: [0.98, 0.58, 2.1] },
  "self-correcting-rag": { beats: [0, 8, 48, 78, 111] },
  "llm-as-judge": { beats: [0, 36, 72, 104, 111] },
  "fastapi-niche-assistant": { beats: [0, 26, 44, 84, 111], near: [0.92, 0.93, 2.6] },
  "ai-workflow-assistant": { beats: [0, 14, 46, 78, 104] },
  "multi-agent-research-team": { beats: [0, 24, 54, 84, 104], wide: true },
  dominoes: { beats: [0, 14, 66, 92], wide: true },
  duck: { beats: [0, 30, 70, 111] },
  pisa: { beats: [0, 52, 90, 111] },
};

// A thing everyone has seen stands for one of mine, in a film that goes with
// the scroll: a whole project on its case study, a habit of the trade between
// two sections of the home page.
export default function Shown({ name, turns }: { name: Shows; turns?: boolean }) {
  const { line, steps } = useContent().words.films[name];
  const cut = CUTS[name];
  return (
    <Stage name="shown" line={line} turns={turns}>
      <Film name={name} words={`${steps.join(" ")} `} cut={cut} wide={cut.wide} />
      <ol className={cut.wide ? "steps steps--across" : "steps"}>
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </Stage>
  );
}
