import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// The 4-bit model (case-studies/fastapi-niche-assistant): sixteen places, of
// which four are kept.
const PI = "3.14159265358979";

export default function Rounded() {
  const { line, steps, caveat, point } = useContent().words.rounded;
  return (
    <Stage name="rounded" line={line} turns>
      <p className="rounded" aria-hidden="true">
        {[...PI].map((sign, i) => (
          <span key={i}>
            <b>{sign === "." ? point : sign}</b>
          </span>
        ))}
      </p>
      <ol className="steps steps--across">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="aside">{caveat}</p>
    </Stage>
  );
}
