import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Screenshot } from "@/components/case-study/Figure";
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
      glance={[
        {
          label: "Orchestration",
          value: "A fixed three-stage pipeline: research, coding, synthesis. No agent delegates to another; only the research stage has a tool.",
        },
        {
          label: "Checks on the report",
          value: "Links must be URLs the search actually returned, and code blocks must parse. The app does not check that a source supports its claim; a command-line option does. The code is never run.",
        },
        {
          label: "Resilience",
          value: "Persisted jobs, a heartbeat sweep and graceful drain on deploy; a stage that exhausts its retries re-runs on a fallback model.",
        },
        {
          label: "Quality",
          value: "Measured on twelve topics: three agents did no better than one agent with the same model. In both, the cited page fully supports only a quarter to a third of the cited statements.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problem",
          content: (
            <>
              <p>
                You give it a technical topic and get back a cited report with code examples. The hard part was running
                real agents on free tiers, where rate limits and restarts are routine, and keeping the demo up.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Architecture",
          content: (
            <>
              <Figure caption="One container serves the app, the API and the event stream; the three stages run in order in a job thread.">
                <Diagram
                  spec={flow}
                  title="Multi-Agent Research Team architecture"
                  description="A React app submits a topic to a FastAPI service in one container on Render and streams progress over server-sent events. The service persists jobs, events and heartbeats in Postgres or SQLite. A job runner executes three stages in order: Research, which calls Serper or Tavily web search; Coding, with no tools; and Synthesis, with no tools. All stages call a language model through LiteLLM with per-stage fallback, and the finished report goes through link and code checks."
                />
              </Figure>
              <p>
                The stages are CrewAI agents, but they are not run as a crew that plans for itself. Each task is
                executed on its
                own, in a fixed order, with delegation and code execution switched off and a 6,000-character cap on
                what one
                stage passes to the next. The research agent is the only one with a tool: a web search with a budget of
                two,
                four or six calls depending on the depth requested. Within that budget it decides for itself what to
                search for.
              </p>
              <p>
                Events are written to the database and streamed to the browser, and a reconnecting browser resumes from
                the last
                event it saw. Jobs are persisted before they start; a heartbeat every 15 seconds and a sweep every 30
                mark a job
                that has gone silent for 90 seconds as interrupted, queued jobs are picked up after a restart, and a
                deploy
                gives running jobs about 80 seconds to finish.
              </p>
              <Figure caption="A completed run with each stage's timing, searches and model requests.">
                <Screenshot image="research-team" alt="A completed research run on vector databases for retrieval-augmented generation: the research, coding and manager agents each marked completed, with their timings, web searches and model requests, beside the free-tier quota." />
              </Figure>
            </>
          ),
        },
        {
          id: "decisions",
          title: "Decisions and trade-offs",
          content: (
            <ul>
              <li>
                <strong>A pipeline instead of a self-organising crew.</strong> A crew that decides its own steps is
                harder to bound in
                cost and harder to recover mid-run. Running each stage separately means a failed stage can be retried,
                or
                re-run on another model, without starting over.
              </li>
              <li>
                <strong>A thread pool instead of Celery or a queue service.</strong> One container on a free tier has
                no room for a broker, so the database is the queue.
              </li>
              <li>
                <strong>Fallback per stage.</strong> Each model call retries with backoff, jitter and the
                provider&apos;s
                Retry-After within a 60-second budget; when that runs out, the current stage re-runs on the next
                configured
                model and later stages stay there. The code supports Groq, Gemini, OpenRouter, OpenAI-compatible
                endpoints and
                Ollama; the live demo&apos;s fallback is a second, smaller Groq model.
              </li>
              <li>
                <strong>Quotas that keep the demo free.</strong> Ten runs per visitor and twenty in total a day, one
                running at a
                time and five queued.
              </li>
            </ul>
          ),
        },
        {
          id: "evaluation",
          title: "Evaluation",
          content: (
            <>
              <p className="callout">
                The evaluation found no advantage of three agents over one. The single agent scored slightly higher
                with a third
                of the tokens, but the difference is too small to say that it is better.
              </p>
              <p>
                The evaluation has 12 topics with 70 points, each taken from a named source before the reports were
                written. A
                judge model from another family scores how many points a report covers and whether the cited pages
                support it.
                The baseline is a single agent with the same model and search budget, which tests whether three agents
                are worth
                it.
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
                Both intervals include zero. The citations are the weak spot of both systems: about a fifth to a
                quarter of the
                cited statements were not found on the cited page. Some errors are serious. The three agents described a
                CRISPR therapy as one that uses a viral vector.
              </p>
              <p>
                The test is small, with one report per system and topic, and no person has rated the reports. All 24
                reports and
                every verdict are in the repository.
              </p>
              <p>The app itself checks less than that on every run, and each report says so in its methodology
              section:</p>
              <ul>
                <li>
                  <strong>Citations.</strong> Every link in the report is compared with the URLs the search tool
                  actually
                  returned; links that were not retrieved are flagged. This catches invented URLs. It does not check
                  that a
                  retrieved page says what the report says it does, and a failed check does not stop the report. On the
                  command
                  line, <code>--check-claims</code> opens the cited pages and names the statements they do not support.
                </li>
                <li>
                  <strong>Code.</strong> Python blocks are parsed to confirm they are syntactically valid. They are
                  never run, so an example that parses can still fail.
                </li>
              </ul>
              <p>
                The software around the agents is tested: 468 backend tests (two of them against Postgres), 60 frontend
                tests and
                19 end-to-end browser tests in CI, with 92% backend coverage.
              </p>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Limitations and next steps",
          content: (
            <ul>
              <li>Three agents cost three times the tokens of one and have not been shown to write a better report.</li>
              <li>A citation shows where a statement came from. The page may not fully support it.</li>
              <li>A job interrupted mid-run is marked failed and does not resume from its last completed stage.</li>
              <li>There is a single instance, and the demo&apos;s fallback stays within one provider.</li>
              <li>
                Next: citations that their page supports more often, and resuming an interrupted job from its last
                finished
                stage.
              </li>
            </ul>
          ),
        },
      ]}
    />
  );
}
