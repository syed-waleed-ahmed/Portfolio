import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// The link check (case-studies/multi-agent-research-team) as a detective would
// pin it to a board: a thread from every link in the report to the page the
// search found, and one that leads nowhere. Which found page each belongs to:
const THREADS = [2, 0, 1];

export default function Traced() {
  const { line, found, pages, report, links, flag, steps, caveat } = useContent().words.traced;
  return (
    <Stage name="traced" line={line} turns>
      <div className="traced">
        <p>{report}</p>
        <p>{found}</p>
        <ol>
          {links.map((link, i) => (
            <li key={link} className="paper">
              {link}
              {i === links.length - 1 && <strong>{flag}</strong>}
            </li>
          ))}
        </ol>
        <svg viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">
          {THREADS.map((to, from) => (
            <path key={from} d={`M0 ${from * 100 + 50}C40 ${from * 100 + 80} 60 ${to * 100 + 80} 100 ${to * 100 + 50}`} />
          ))}
          <path d="M0 350C30 380 50 300 62 398" />
        </svg>
        <ul>
          {pages.map((page) => (
            <li key={page} className="paper">
              {page}
            </li>
          ))}
        </ul>
      </div>
      <ol className="steps steps--across">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="aside">{caveat}</p>
    </Stage>
  );
}
