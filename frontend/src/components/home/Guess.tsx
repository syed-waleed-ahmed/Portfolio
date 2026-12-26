import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// What a language model does all day, for a reader who has wondered: a sentence
// with three gaps, and for each gap the words it could be and how likely each
// is. The likeliest goes in, and it starts again.
export default function Guess() {
  const { line, start, rounds, steps, odds } = useContent().words.guess;
  return (
    <Stage name="guess" line={line} turns>
      <p className="guess__said">
        {start}
        {rounds.map(([[word]]) => (
          <span key={word}>
            {" "}
            <b>{word}</b>
          </span>
        ))}
        .
      </p>
      <div className="guess__rounds" aria-hidden="true">
        {rounds.map((round) => (
          <div key={round[0][0]} className="guess__round">
            {round.map(([word, percent]) => (
              <p key={word}>
                <span>{word}</span>
                <svg viewBox="0 0 76 1" preserveAspectRatio="none">
                  <path d={`M0 0h${percent}v1H0z`} />
                </svg>
                <span>{percent}%</span>
              </p>
            ))}
          </div>
        ))}
      </div>
      <ol className="steps steps--across">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="aside">{odds}</p>
    </Stage>
  );
}
