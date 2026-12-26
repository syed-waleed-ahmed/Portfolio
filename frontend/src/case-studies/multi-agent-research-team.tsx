import CaseStudy from "@/components/case-study/CaseStudy";
import Traced from "@/components/case-study/Traced";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, SECURITY.md, docs (ARCHITECTURE.md,
// DESIGN_DECISIONS.md, EVALUATION.md), evals/results/gpt-oss-120b, src
// (crew.py, agents.py, report.py, claims.py, providers.py, web/jobs.py) and
// CI run 51792404256 for the test counts.
const project = projectBySlug("multi-agent-research-team")!;

const flow: DiagramSpec = {
  width: 920,
  height: 370,
  nodes: [
    { id: "ui", label: "React app", note: "live progress over SSE", x: 100, y: 60, kind: "actor" },
    { id: "api", label: "FastAPI", note: "one container, Render", x: 370, y: 60, width: 180 },
    { id: "db", label: "Postgres or SQLite", note: "jobs, events, heartbeats", x: 700, y: 60, width: 210, kind: "store" },
    { id: "research", label: "Research", note: "web search, 2 to 6 calls", x: 110, y: 200 },
    { id: "coding", label: "Coding", note: "no tools", x: 360, y: 200, width: 160 },
    { id: "synthesis", label: "Synthesis", note: "the 'manager', no tools", x: 610, y: 200 },
    { id: "check", label: "Report checks", note: "links, code parses", x: 610, y: 320 },
    { id: "search", label: "Serper, Tavily", note: "search, with fallback", x: 110, y: 320, kind: "external" },
    { id: "llm", label: "LLM via LiteLLM", note: "per-stage fallback", x: 840, y: 200, width: 150, kind: "external" },
  ],
  edges: [
    { from: "ui", to: "api", label: "SSE", both: true },
    { from: "api", to: "db", label: "jobs, events", both: true },
    { from: "api", to: "research", label: "job runner", labelOffset: [-30, 4] },
    { from: "research", to: "coding", label: "notes" },
    { from: "coding", to: "synthesis", label: "examples" },
    { from: "synthesis", to: "check", label: "report", labelOffset: [32, 4] },
    { from: "research", to: "search", dashed: true },
    { from: "synthesis", to: "llm", dashed: true },
  ],
};

// The support difference is the mean over topics, so it is not the difference of
// the two pooled shares.
const RESULTS = [
  { what: "Expected points covered", three: "65%", one: "69%", difference: "-0.040 (-0.131 to +0.039)" },
  { what: "Cited statements their page fully supports", three: "32 of 127 (25%)", one: "55 of 165 (33%)", difference: "-0.084 (-0.170 to +0.003)" },
  { what: "Tokens per report", three: "15,524", one: "5,046", difference: "3.1 times as many" },
];

export default function MultiAgentResearchTeamCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Sole author, rebuilding a command-line prototype into a hosted web platform."
      glance={{
        problem:
          "An AI that writes a report can make up its sources, and an invented link looks as good as a real one. Teams of AIs are also in fashion, and I wanted to know whether a team is worth it.",
        does: "You give it a topic and watch the work go from one AI to the next until there is a report. A link that the search never returned gets a flag.",
        result:
          "On 12 topics the team did no better than one AI on its own, and got through 3.1 times as much text to do it. It is a small test, and another AI gave the marks.",
        catch: "A real link is not a proof. In the same test, only a quarter of what the team said with a link was fully backed by the page behind it.",
      }}
      steps={[
        'Give the team a topic. This one is "How does coffee keep programmers awake?"',
        "Three agents work, one after another, and you can follow each of them. It took 39 seconds, which the film plays 7 times faster.",
        "The app looks up every link of the report in the search results, and finds 7 of 7.",
        "You get the report, with its 10 sources beside it.",
      ]}
      shows="A recording of the hosted demo, with the live model answering. A match means that the search found the page, not that somebody checked every claim, and the app says so itself. Twice the AI provider told the third agent to slow down, and that waiting is part of the 39 seconds."
      scene={<Traced />}
      how={{
        plain: (
          <>
            <p>
              Think of a relay race. Each agent takes the work of the one before, does its own part and hands it on. Nobody discusses the route, because the
              order is fixed.
            </p>
            <p>
              Only the first may search the web: two, four or six times, depending on how deep you want it to go. What to look for it decides for itself. The
              other two work with what they are given, so there is a ceiling to what a report can cost.
            </p>
            <p>
              It all runs on free plans, and on a free plan an AI provider regularly says: not now, too many questions. Then the agent waits and tries again. If
              that does not help, another model takes over that part, and what was finished before is kept.
            </p>
          </>
        ),
        deep: (
          <>
            <Figure caption="One container serves the app, the API and the event stream; the three stages run in order in a job thread.">
              <Diagram
                spec={flow}
                title="Multi-Agent Research Team architecture"
                description="A React app submits a topic to a FastAPI service in one container on Render and streams progress over server-sent events. The service persists jobs, events and heartbeats in Postgres or SQLite. A job runner executes three stages in order: Research, which calls Serper or Tavily web search; Coding, with no tools; and Synthesis, with no tools. All stages call a language model through LiteLLM with per-stage fallback, and the finished report goes through link and code checks."
              />
            </Figure>
            <p>
              The stages are CrewAI agents, but they are not run as a crew that plans for itself. Each task is executed on its own, with delegation and code
              execution switched off and a 6,000-character cap on what one stage passes to the next.
            </p>
            <p>
              Events are written to the database and streamed to the browser, and a reconnecting browser resumes from the last event it saw. Jobs are persisted
              before they start; a heartbeat every 15 seconds and a sweep every 30 mark a job that has gone silent for 90 seconds as interrupted, queued jobs
              are picked up after a restart, and a deploy gives running jobs about 80 seconds to finish.
            </p>
            <h3>What is checked on every report</h3>
            <ul>
              <li>
                <strong>Citations.</strong> Every link in the report is compared with the URLs the search tool actually returned; links that were not retrieved
                are flagged. A failed check does not stop the report. On the command line, <code>--check-claims</code> opens the cited pages and names the
                statements they do not support.
              </li>
              <li>
                <strong>Code.</strong> Python blocks are parsed to confirm they are syntactically valid.
              </li>
            </ul>
            <h3>Decisions and trade-offs</h3>
            <ul>
              <li>
                <strong>A pipeline instead of a self-organising crew.</strong> A crew that decides its own steps is harder to bound in cost and harder to
                recover mid-run. Running each stage separately means a failed stage can be retried, or re-run on another model, without starting over.
              </li>
              <li>
                <strong>A thread pool instead of Celery or a queue service.</strong> One container on a free tier has no room for a broker, so the database is
                the queue.
              </li>
              <li>
                <strong>Fallback per stage.</strong> Each model call retries with backoff, jitter and the provider&apos;s Retry-After within a 60-second budget;
                when that runs out, the current stage re-runs on the next configured model and later stages stay there. The code supports Groq, Gemini,
                OpenRouter, OpenAI-compatible endpoints and Ollama; the live demo&apos;s fallback is a second, smaller Groq model.
              </li>
            </ul>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              It does write reports. Whether that takes a team is another matter. I gave the same 12 topics to the three agents and to a single one with the
              same model, and had written down beforehand what a good report must mention. The team covered 65% of those points and the single agent 69%. On so
              few topics that is a draw.
            </p>
            <p>So I built a team, tested it, and could not show that it beats one agent working alone. Plenty of teams never get tested.</p>
            <p>
              The weak spot of both is the sources. Another AI opened the pages they cite, and about a fifth to a quarter of the statements were not there at
              all. No person has rated the reports, so take the marks as a machine&apos;s opinion of a machine.
            </p>
          </>
        ),
        deep: (
          <>
            <p>
              The evaluation has 70 points over the 12 topics, each taken from a named source. A judge model from another family scores how many points a report
              covers and whether the cited pages support it. The single agent has the same search budget too.
            </p>
            <DataTable caption="Both systems on 12 topics, December 2026, with 95% bootstrap intervals over topics">
              <thead>
                <tr>
                  <th scope="col">Measure</th>
                  <th scope="col" className="num">
                    Three agents
                  </th>
                  <th scope="col" className="num">
                    One agent
                  </th>
                  <th scope="col" className="num">
                    Mean difference (95% CI)
                  </th>
                </tr>
              </thead>
              <tbody>
                {RESULTS.map((row) => (
                  <tr key={row.what}>
                    <th scope="row">{row.what}</th>
                    <td className="num">{row.three}</td>
                    <td className="num">{row.one}</td>
                    <td className="num">{row.difference}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p>
              Both intervals include zero. Some errors are serious: the three agents described a CRISPR therapy as one that uses a viral vector. There is one
              report per system and topic, and all 24 reports and every verdict are in the repository.
            </p>
            <p>
              The software around the agents is tested: 468 backend tests (two of them against Postgres), 60 frontend tests and 19 end-to-end browser tests in
              CI, with 92% backend coverage.
            </p>
          </>
        ),
      }}
      limits={
        <ul>
          <li>The code examples are checked for grammar and never run. One that looks fine can still fail.</li>
          <li>A job that is interrupted halfway counts as failed. It does not go on from where it was.</li>
          <li>There is one server, and the spare model comes from the same provider as the first. If the provider is down, the team has the day off.</li>
          <li>To keep it free, the demo allows ten reports per visitor and twenty in all a day, one at a time, with five in the queue.</li>
          <li>Next: sources that back what is said more often, and a job that goes on after the last part it finished.</li>
        </ul>
      }
    />
  );
}
