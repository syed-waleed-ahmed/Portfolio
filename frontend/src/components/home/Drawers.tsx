import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

const COLUMNS = Array.from({ length: 12 }, (_, i) => i * 5);
const ROWS = [0, 1, 2, 3, 4];

// The slow queries at Jubilee Life (content/experience.ts) as a cabinet: asked
// badly, the database opens every drawer up to the one it wants; asked well, it
// leaves two rows in five shut, which is the 40% of the job.
export default function Drawers() {
  const { line, asked, waits, made } = useContent().words.drawers;
  return (
    <Stage name="drawers" line={line}>
      <div className="drawers">
        {asked.map((how, i) => (
          <figure key={how}>
            <figcaption>{how}</figcaption>
            <svg viewBox="-0.8 -0.8 61.1 41.1" preserveAspectRatio="none" aria-hidden="true">
              <path d="M-0.8-0.8h61.1v41.1H-0.8z" className="drawers__case" />
              {ROWS.map((row) => {
                const fronts = COLUMNS.map((x) => `M${x} ${row * 8}h4.5v7.5h-4.5z`).join("");
                return (
                  <g key={row} className="drawers__row">
                    <path d={fronts} />
                    <path d={fronts} className="drawers__open" />
                    <path d={COLUMNS.map((x) => `M${x + 1.4} ${row * 8 + 2}h1.7v1.1h-1.7z`).join("")} className="drawers__handles" />
                  </g>
                );
              })}
              <path d="M55 32h4.5v7.5H55z" className="drawers__found" />
            </svg>
            <p>
              <i />
              <span>{waits[i]}</span>
            </p>
          </figure>
        ))}
      </div>
      <p className="aside">{made}</p>
    </Stage>
  );
}
