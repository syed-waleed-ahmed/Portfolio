import CaseStudy from "@/components/case-study/CaseStudy";
import Checked from "@/components/case-study/Checked";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, docs/architecture.md, docs/deployment.md,
// SECURITY.md, backend/app/agents (graph.py, verification.py, runner.py) and
// CI run 45018839209 on main (2026-11-22) for the test counts.
const project = projectBySlug("ai-workflow-assistant")!;

const graph: DiagramSpec = {
  width: 920,
  height: 380,
  nodes: [
    { id: "ui", label: "Next.js app", note: "Vercel", x: 100, y: 60, kind: "actor" },
    { id: "api", label: "FastAPI", note: "Render, one instance", x: 370, y: 60, width: 180 },
    { id: "db", label: "Postgres + storage", note: "Supabase: jobs, Parquet", x: 700, y: 60, width: 210, kind: "store" },
    { id: "plan", label: "Plan", note: "LLM picks up to 8 tools", x: 110, y: 200 },
    { id: "tools", label: "pandas tools", note: "16, deterministic", x: 360, y: 200, width: 180 },
    { id: "verify", label: "Verify", note: "did a tool succeed?", x: 650, y: 200 },
    { id: "report", label: "Report", note: "LLM, structured draft", x: 650, y: 320 },
    { id: "ground", label: "Ground", note: "check the figures", x: 360, y: 320, width: 180 },
    { id: "llm", label: "Groq", note: "gpt-oss-120b", x: 840, y: 260, width: 120, kind: "external" },
  ],
  edges: [
    { from: "ui", to: "api", label: "/api", both: true },
    { from: "api", to: "db", label: "jobs, data", both: true },
    { from: "api", to: "plan", label: "worker thread", labelOffset: [-36, 4] },
    { from: "plan", to: "tools", label: "tool calls" },
    { from: "tools", to: "verify" },
    { from: "verify", to: "report" },
    { from: "report", to: "ground", label: "draft" },
    { from: "ground", to: "report", label: "one correction", curve: 54, labelOffset: [0, 14], dashed: true },
    { from: "report", to: "llm", dashed: true },
  ],
};

export default function AiWorkflowAssistantCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Sole author, rebuilding an earlier command-line prototype into a multi-user web service."
      glance={{
        problem:
          "Ask an AI about a spreadsheet and you often get a fluent answer with plausible, wrong numbers. It is good with words, and a sum looks like words to it.",
        does: "It lets the AI choose the sums and write the report, and keeps it away from the calculator. A figure in the findings that matches no result is corrected or flagged.",
        result:
          "You can follow every figure in the findings back to the sum it came from. How often a whole report is right I have not measured yet, so I claim nothing.",
        catch: "The check reads numbers, not sentences. A correct figure next to the wrong region would pass, so the reading is still up to you.",
      }}
      steps={[
        "Give it a spreadsheet, or press the button for the sample: 2,400 rows of made-up sales.",
        'Ask in your own words, such as "Which region brings in the most money, and which one the least?"',
        "The AI writes down its plan and picks the sums, and tested code does them while you watch.",
        "Every figure in the report is looked up in the results, and here all 9 were found.",
        "Read the answer: North America brings in the most, 4,851,042.44, and Latin America the least, 1,002,437.59, each with a tick.",
      ]}
      shows="A recording of a copy on my own computer, with the live model answering. The question is an easy one that needed a single sum. A tick says that the number was computed from the file, not that the conclusion is right. The live demo asks you to make an account first, which the film skips."
      scene={<Checked />}
      how={{
        plain: (
          <>
            <p>
              Think of a restaurant. The AI is the waiter: it takes your order, passes it on and describes what comes out. It is not allowed in the kitchen.
            </p>
            <p>
              The kitchen is 16 calculations that I wrote and tested, such as totals, averages and finding what stands out. The AI picks from that menu and
              nothing else. If your question needs something that is not on it, you get no answer, which I prefer to a creative one.
            </p>
            <p>
              Once the report is written, a program reads it back and looks for each figure among the results. If some are missing, the AI gets one chance to
              write it again. What is still missing after that is flagged, where you can see it.
            </p>
          </>
        ),
        deep: (
          <>
            <Figure caption="The service (top) and the LangGraph run behind one analysis (below). Only Plan and Report call the model.">
              <Diagram
                spec={graph}
                title="AI Workflow Assistant architecture"
                description="A Next.js app on Vercel rewrites /api requests to a FastAPI service on Render, which claims analysis jobs from Supabase Postgres and reads datasets stored as Parquet. A worker thread runs a LangGraph graph: Plan, where the model picks up to eight tools; deterministic pandas tools; Verify, which checks that a tool succeeded; Report, where the model writes a structured draft using Groq; and Ground, which checks every figure and can send the draft back for one correction."
              />
            </Figure>
            <p>
              Uploads go straight to the backend with a signed five-minute ticket and are stored as Parquet. An analysis is a row in Postgres that a worker
              claims with a conditional update, heartbeats while it runs, and re-queues once if the heartbeat goes stale; progress events are written to a table
              the browser polls. Each run is bounded: 16 tool calls, five rounds, seven minutes and a 7,600-token request budget.
            </p>
            <h3>How a number is checked</h3>
            <p>After the model drafts a report, a deterministic step reads it back:</p>
            <ol>
              <li>
                It extracts every number from the title, summary, data-quality note, key metrics, findings and anomalies, understanding currency, percentages
                and thousands, millions and billions. Recommendations and stated limitations are exempt.
              </li>
              <li>It skips dates, evidence references, integers up to 12 and calendar years.</li>
              <li>
                Each remaining number must match a value from a successful tool result, the dataset profile, a tool argument or the user&apos;s question, within
                half a unit of the last digit shown or 0.5%, whichever is larger.
              </li>
              <li>
                If any fail and time allows, the report is regenerated once with the unverified figures listed; otherwise they are flagged in the report and the
                run is marked partially verified.
              </li>
            </ol>
            <p className="callout">
              The check only looks at where a number comes from. A number can pass because it happens to match an unrelated value, and numbers repeated from the
              question always pass.
            </p>
            <h3>Security and reliability</h3>
            <ul>
              <li>
                Passwords hashed with Argon2id; sessions are random tokens stored only as hashes, in HttpOnly cookies, with double-submit CSRF protection.
              </li>
              <li>Another user&apos;s dataset or analysis answers 404, tested across 14 routes.</li>
              <li>
                Uploads are typed by their bytes, not their names, and checked for zip bombs; spreadsheet formulas are never evaluated, and exports escape cells
                that could become formulas.
              </li>
              <li>Calculated columns are parsed into a syntax tree that allows arithmetic only, tested against about 30 injection payloads.</li>
              <li>The service refuses to start with an unsafe production configuration.</li>
            </ul>
            <h3>Decisions and trade-offs</h3>
            <ul>
              <li>
                <strong>Fixed tools instead of generated code.</strong> Letting the model write and run pandas code fixes the arithmetic, but it also gives the
                model an interpreter, and on a multi-user service that is a security problem.
              </li>
              <li>
                <strong>Polling instead of server-sent events.</strong> This is simpler to run behind the Vercel rewrite and adds at most one poll interval of
                delay.
              </li>
              <li>
                <strong>No LangGraph checkpointing.</strong> A run that dies starts again from the beginning, which is acceptable for runs bounded at seven
                minutes.
              </li>
              <li>
                <strong>pandas for everything.</strong> DuckDB would have been a second engine with its own set of tests.
              </li>
            </ul>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              The sums do. In Italy 1.234 is more than a thousand and in America it is a little more than one, so I wrote the same made-up orders in ten
              notations and compared the results with answers worked out separately: all 510 figures were right. That covers reading a file and adding it up,
              not whether the AI asks for the right sum.
            </p>
            <p>
              How often a whole report is right, I don&apos;t know. To find out I need a list of questions with answers that are known to be correct, and I have
              not made it yet. I could have put a nice percentage here. It would have been the only number on this page without a tick.
            </p>
          </>
        ),
        deep: (
          <>
            <p>What has been tested, and how far it goes:</p>
            <ul>
              <li>
                The 510 figures are 51 for each notation, such as US, Italian and German files, over 2,400 sample orders. The answers they are compared with are
                computed in plain Python.
              </li>
              <li>CI runs 594 backend tests against both SQLite and Postgres and 144 frontend tests on every change.</li>
              <li>
                An analysis takes 13,000 to 17,000 tokens and 45 to 90 seconds on Groq&apos;s free tier. The one in the film needed a single tool call and was
                quicker.
              </li>
            </ul>
          </>
        ),
      }}
      limits={
        <ul>
          <li>It reads one file at a time, and has one AI provider. If that one is down, so is this.</li>
          <li>The free plan behind it allows roughly 12 to 15 analyses a day, for all visitors together. Come early.</li>
          <li>There is no way yet to reset a forgotten password, no second step at login and no record of who did what.</li>
          <li>
            Next: a small set of questions about the sample files with answers checked by hand, to mark both the figures and what is said about them. Then there
            will be a percentage.
          </li>
        </ul>
      }
    />
  );
}
