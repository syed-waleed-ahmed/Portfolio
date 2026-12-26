import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// The warning for long answers (case-studies/llm-as-judge): two that say the
// same, one of them at length, and marks that go up with every sentence.
export default function Longer() {
  const { line, question, short, long, flag, steps } = useContent().words.longer;
  return (
    <Stage name="longer" line={line} turns>
      <div className="longer">
        <p className="longer__question">{question}</p>
        <div className="paper">
          <p>{short}</p>
          <i aria-hidden="true" />
        </div>
        <div className="paper">
          <p>
            {long.map((sentence) => (
              <span key={sentence}>{sentence} </span>
            ))}
          </p>
          <i aria-hidden="true" />
          <strong>{flag}</strong>
        </div>
      </div>
      <ol className="steps steps--across">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </Stage>
  );
}
