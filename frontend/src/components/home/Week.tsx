import { LuBellRing } from "react-icons/lu";
import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// One place on the board, with everything it will show. Each change is a flap:
// the upper half of what it shows and the lower half of what comes next.
function Place({ shows }: { shows: string[] }) {
  return (
    <span className="place">
      <i className="place__top">{shows.at(-1)}</i>
      <i className="place__foot">{shows[0]}</i>
      {shows.slice(1).map((next, i) => (
        <span key={i} className="flap">
          <i className="place__top">{shows[i]}</i>
          <i className="place__foot">{next}</i>
        </span>
      ))}
    </span>
  );
}

// What RemindrAI does (content/projects.ts), as anyone would tell it: asked on
// Friday, forgotten on Saturday, and on Sunday the phone rings. The board is a
// picture; what happens on it is the text around it.
export default function Week() {
  const { line, ask, board, days, notice, once } = useContent().words.week;
  const places = Array.from(board[0]!, (_, i) => board.map((day) => day[i]!));
  return (
    <Stage name="week" line={line} turns>
      <p className="week__ask">{ask}</p>
      <div className="week__board" aria-hidden="true">
        <div>
          {places.slice(0, 3).map((shows, i) => (
            <Place key={i} shows={shows} />
          ))}
        </div>
        <div>
          {places.slice(3).map((shows, i) => (
            <Place key={i} shows={shows} />
          ))}
        </div>
      </div>
      <ol className="week__days">
        {days.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ol>
      <div className="week__notice">
        <LuBellRing className="icon" aria-hidden="true" />
        <p>
          <small>RemindrAI</small>
          <b>{notice}</b>
        </p>
      </div>
      <p className="aside">{once}</p>
    </Stage>
  );
}
