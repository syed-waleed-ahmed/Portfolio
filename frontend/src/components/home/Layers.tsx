import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// What is under a chat that reminds you of something, taken apart from the top
// down: what is seen, what understands, what remembers, what tries again, and
// what all of it stands on. The sheets are a picture, and the names beside them are the text.
export default function Layers() {
  const { layers, week } = useContent().words;
  return (
    <Stage name="layers" line={layers.line} turns>
      <div className="layers__pile" aria-hidden="true">
        <div className="layer layer--chat">
          <p>{week.ask}</p>
          <p>{layers.reply}</p>
        </div>
        <div className="layer layer--meant">
          {layers.meant.map(([part, is]) => (
            <span key={is}>
              <small>{is}</small>
              {part}
            </span>
          ))}
        </div>
        <div className="layer layer--month">
          {Array.from({ length: 28 }, (_, day) => (
            <i key={day} />
          ))}
        </div>
        <div className="layer layer--tries">
          {layers.tries.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
        <div className="layer layer--coffee">
          <i />
        </div>
      </div>
      <ol className="layers__names">
        {layers.names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ol>
    </Stage>
  );
}
