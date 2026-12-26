import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// The number check (case-studies/ai-workflow-assistant): every figure of the
// report is looked for on the receipt, and the one that is not there is changed.
export default function Checked() {
  const { line, report, said, receipt, sums, caveat } = useContent().words.checked;
  return (
    <Stage name="checked" line={line} turns>
      <div className="checked">
        <div className="paper">
          <p className="checked__title">{report}</p>
          {said.map(([before, figure, after, right]) => (
            <p key={before}>
              {before} <mark>{right ? <s>{figure}</s> : figure}</mark>
              {right ? <ins> {right + after}</ins> : after}
            </p>
          ))}
        </div>
        <div className="paper receipt">
          <p>{receipt}</p>
          <dl>
            {sums.map(([what, sum]) => (
              <div key={what}>
                <dt>{what}</dt>
                <dd>{sum}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <p className="aside">{caveat}</p>
    </Stage>
  );
}
