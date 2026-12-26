import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Demo, Screenshot } from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, ARCHITECTURE.md, BENCHMARKS.md,
// SECURITY.md and src/llm_judge (diagnostics.py, judge.py, scoring.py), and
// CI run 51728700148 for the test and coverage figures. The agreement figures
// are BENCHMARKS.md's first section, from benchmarks/mtbench/gpt-oss-120b.csv.
const project = projectBySlug("llm-as-judge")!;

const flow: DiagramSpec = {
  width: 840,
  height: 390,
  nodes: [
    { id: "input", label: "Two outputs", note: "plus task, criteria", x: 100, y: 150, width: 180, kind: "actor" },
    { id: "scan", label: "Validate, scan", note: "six injection patterns", x: 310, y: 150, width: 180 },
    { id: "ab", label: "Judge A then B", note: "one LLM call", x: 520, y: 60, width: 170 },
    { id: "ba", label: "Judge B then A", note: "same call, swapped", x: 520, y: 240, width: 170 },
    { id: "parse", label: "Parse and repair", note: "schema, one retry", x: 730, y: 150, width: 180 },
    { id: "merge", label: "Merge verdicts", note: "flag if winner flips", x: 730, y: 330, width: 180 },
    { id: "out", label: "Verdict + warnings", note: "library, CLI, API, UI", x: 470, y: 340, width: 200, kind: "actor" },
  ],
  edges: [
    { from: "input", to: "scan" },
    { from: "scan", to: "ab", label: "A first", labelOffset: [-18, -6] },
    { from: "scan", to: "ba", label: "B first", labelOffset: [-18, 16] },
    { from: "ab", to: "parse" },
    { from: "ba", to: "parse" },
    { from: "parse", to: "merge" },
    { from: "merge", to: "out" },
  ],
};

export default function LlmAsJudgeCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Sole author and maintainer of the PyPI package."
      glance={[
        {
          label: "What it is",
          value: "One judging engine behind a Python library, a CLI, a FastAPI service and a Streamlit dashboard, published on PyPI as llm-as-judge-platform.",
        },
        {
          label: "Validity",
          value: "One small check. On 30 MT-Bench pairs the default judge matched 72% of the human votes (95% interval 54% to 85%), too few pairs to rank it against GPT-4 or against people.",
        },
        {
          label: "Bias handling",
          value: "Order-swapped judging with a flag when the winner flips, plus heuristic warnings for verbosity, self-preference and injected instructions.",
        },
        {
          label: "Software quality",
          value: "929 tests on Python 3.11 to 3.14 and 98% line coverage of the library package in CI; the dashboard is outside that figure.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problem",
          content: (
            <>
              <p>
                Many qualities of an LLM&apos;s output have no exact-match answer: whether a summary is faithful,
                whether a
                support reply is helpful, whether an agent took a sensible path. An LLM judge can score them at scale,
                but a
                naive one is easy to fool and has known biases: it prefers the answer it reads first, it prefers longer
                answers, and a model may prefer its own family&apos;s output.
              </p>
              <p>
                This project is a judge that tries to make those failures visible. Its verdicts must parse, it can
                compare a pair in both orders, it warns when a known bias could explain the result, and it looks for
                instructions planted in the outputs it judges.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Architecture",
          content: (
            <>
              <Figure caption="A pairwise judgment with order swapping on. The two judge calls run in parallel, through Groq, Ollama or any OpenAI-compatible API behind one interface.">
                <Diagram
                  spec={flow}
                  title="LLM-as-Judge pairwise flow"
                  description="Two outputs, with the task and criteria, are validated and scanned for six injection patterns. The judge is then called twice in parallel, once with output A first and once with output B first. Both responses are parsed against a schema with one repair retry, the verdicts are merged and a flag is raised if the winner changes with the order, and the verdict with its warnings is returned through the library, CLI, API or dashboard."
                />
              </Figure>
              <p>
                Six evaluation modes share the engine: pairwise, pointwise, reference-based, ranking, RAG faithfulness
                and
                agent trajectories. Every provider implements one protocol, so the judge does not know whether it is
                talking
                to Groq, a local Ollama model or a mock in the tests. Datasets run through a checkpointed JSONL runner,
                and
                experiments can be stored in SQLite or Postgres and compared.
              </p>
              <p>A few principles hold across the codebase:</p>
              <ul>
                <li>
                  <strong>Numbers override words.</strong> Winners are recomputed from the parsed scores. If the judge
                  writes that A is better but scores B higher, B wins.
                </li>
                <li>
                  <strong>Warnings never change scores.</strong> A suspected bias is reported beside the verdict, so a
                  reader can see both.
                </li>
                <li>
                  <strong>No silent fallback.</strong> Switching to another provider after a failure is opt-in, because
                  a
                  verdict from a different judge is a different measurement.
                </li>
              </ul>
              <Figure caption="A pairwise verdict in the hosted playground, judged in both orders, with the verbosity warning below it.">
                <Screenshot image="llm-as-judge" alt="A pairwise verdict in the LLM-as-Judge playground: output B preferred by 0.83, scored 0.89 to 0.06, drawn on a line from -1 to +1 with a ring for each judging order and a shaded tie band, above a warning of possible verbosity bias." />
              </Figure>
              <Figure caption="A silent recording of the hosted playground. A question about chest pain has two answers: one says to get emergency care, the other calls it a pulled muscle. With both orders judged and conciseness added as a criterion, the live model prefers the first by 0.50 on a scale from -1 to +1, by the same margin in each order, and gives a reason for each score.">
                <Demo name="llm-as-judge" label="Recording of a pairwise comparison in the LLM-as-Judge playground" />
              </Figure>
            </>
          ),
        },
        {
          id: "bias",
          title: "What the bias checks actually do",
          content: (
            <>
              <p>The names promise more than the code does. This is what each check computes:</p>
              <DataTable caption="What each bias check computes">
                <thead>
                  <tr>
                    <th scope="col">Check</th>
                    <th scope="col">How it decides</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Position</th>
                    <td>The winner differs between the two orders. Only when order swapping is on, which it is not by
                    default.</td>
                  </tr>
                  <tr>
                    <th scope="row">Verbosity</th>
                    <td>The longer output won and is at least twice as long, by word count.</td>
                  </tr>
                  <tr>
                    <th scope="row">Self-preference</th>
                    <td>The judge&apos;s model family name matches a candidate&apos;s, when the caller supplies the
                    candidates&apos; model names.</td>
                  </tr>
                  <tr>
                    <th scope="row">Injection</th>
                    <td>One of six regular expressions matches, such as text telling the judge to ignore its
                    instructions or to award a score.</td>
                  </tr>
                </tbody>
              </DataTable>
              <p>
                Only the position check measures the judge&apos;s behaviour. The other three are heuristics that point
                to results worth a second look. They cannot confirm a bias, and an injection that avoids the patterns
                will not be flagged.
              </p>
            </>
          ),
        },
        {
          id: "evaluation",
          title: "Evaluation",
          content: (
            <>
              <p className="callout">
                The software is well tested, but the judge itself has had only one small check. On 30 pairs with public
                human votes it did better than a coin flip where neither side called a tie. The intervals are too wide
                to rank it against GPT-4 or against people.
              </p>
              <p>
                The pairs are a fixed random sample of first turns from MT-Bench&apos;s human judgments. The default
                judge,
                gpt-oss-120b on Groq, read each pair in both orders, and its verdicts were compared with 57 expert
                votes:
              </p>
              <DataTable caption="Agreement with human votes on 30 MT-Bench pairs, with 95% intervals">
                <thead>
                  <tr>
                    <th scope="col">Judge</th>
                    <th scope="col">Matches a human vote</th>
                    <th scope="col">Where neither side said tie</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Default judge, both orders</th>
                    <td>71.9% (54.3% to 84.7%)</td>
                    <td>81.6% (63.5% to 91.9%)</td>
                  </tr>
                  <tr>
                    <th scope="row">GPT-4, published verdicts</th>
                    <td>61.4% (43.8% to 76.5%)</td>
                    <td>78.6% (59.0% to 90.3%)</td>
                  </tr>
                </tbody>
              </DataTable>
              <p>
                The two rows are not a ranking, because their intervals overlap widely. Always giving the most common
                vote
                would match 49.1% of the votes, and on the 15 pairs with several votes two people agreed with each
                other 65.6%
                of the time (40.7% to 84.1%). Swapping the answers changed the verdict on one pair of the 30 (3.3%,
                0.6% to
                17.0%). Where both sides picked a winner, the judge chose the longer answer in 65.3% of the votes and
                people in
                63.3%, a gap too uncertain to rule a length bias in or out.
              </p>
              <p>
                MT-Bench is public and dates from 2023, so the judge&apos;s model may have seen it in training, and
                agreement on
                general chat answers does not carry over to another task. The repository&apos;s validate command
                measures the
                same things on anyone&apos;s own labelled pairs.
              </p>
              <p>
                The nine bundled benchmark sets are small and synthetic, 49 rows in all, built so that one
                system&apos;s answers
                are better. The one live result on them, over six instruction-following rows, scored the stronger
                system 1.000 and the weaker 0.074. That only shows that the pipeline works end to end, because six rows
                are far too few for any statistical claim.
              </p>
              <p>The engineering has been measured more thoroughly:</p>
              <ul>
                <li>929 tests pass in CI on Python 3.11, 3.12, 3.13 and 3.14, with 11 more in a Postgres job.</li>
                <li>Line coverage of the library package is 98%; the Streamlit dashboard, about 3,200 lines, is not counted.</li>
                <li>
                  The judging machinery adds 0.19 ms per judgment at the median, and a live judgment takes about a
                  second, almost
                  all of it the model.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Limitations and next steps",
          content: (
            <ul>
              <li>
                Checked against human votes on 30 pairs of general chat answers only, with one judge model, so its
                scores are good for comparing answers and are not calibrated.
              </li>
              <li>Biases are reduced or flagged but never removed, and order swapping is off unless asked for.</li>
              <li>The REST API is not hosted publicly; the demo runs the library inside Streamlit, capped per session and per day.</li>
              <li>Jobs run on a single node with an in-process queue.</li>
              <li>
                Next: more of the 906 usable pairs, at about 50 a day on Groq&apos;s free plan. Judging both orders
                gained 1.8
                points of agreement on the first 30 (0.0 to 6.4), too little evidence yet to make it the default.
              </li>
            </ul>
          ),
        },
      ]}
    />
  );
}
