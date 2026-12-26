import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// How seven shops in Italy might write one yoghurt on the shelf.
const LABELS = [
  ["YOG.GRECO BCO 0% G150", "1,19"],
  ["Yogurt greco magro bianco", "1,25"],
  ["GRECO BIANCO S/GRASSI", "0,99"],
  ["Bianco alla greca 0%", "1,09"],
  ["YOGURT GR. MAGRO X1", "1,15"],
  ["yogurt greco 0,0 bianco", "1,29"],
  ["Y.GRECO MAGRO 150G", "1,05"],
] as const;

// The job at Fruugle (content/experience.ts) as a picture: seven price labels,
// and they turn out to be the same thing.
export default function Same() {
  const { line, found, name, made } = useContent().words.same;
  return (
    <Stage name="same" line={line}>
      <div className="labels" aria-hidden="true">
        {LABELS.map(([text, price]) => (
          <div key={text} className="label">
            <span>{text}</span>
            <b>{price}</b>
            <i />
          </div>
        ))}
        <div className="label label--one">
          <span>{found}</span>
          <b>{name}</b>
        </div>
      </div>
      <p className="aside">{made}</p>
    </Stage>
  );
}
