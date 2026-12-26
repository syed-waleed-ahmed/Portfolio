import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// The grounding check and its one correction (case-studies/self-correcting-rag)
// as homework: what has a page behind it is ticked, and what has none is struck
// out and written again.
export default function Homework() {
  const { line, question, answers, who, passed } = useContent().words.homework;
  return (
    <Stage name="homework" line={line} turns>
      <div className="paper homework">
        <p>{question}</p>
        <ol>
          {answers.map(([text, page]) => (
            <li key={text}>
              <span data-struck={page ? undefined : text}>{text}</span> <small>{page || who}</small>
            </li>
          ))}
        </ol>
      </div>
      <p className="aside">{passed}</p>
    </Stage>
  );
}
