import CaseStudy from "@/components/case-study/CaseStudy";
import Longer from "@/components/case-study/Longer";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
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
      glance={{
        problem:
          "AI writes more answers than people have time to grade. An AI can grade them, but it tends to favour the answer it reads first, and the longer one.",
        does: "It reads two answers to the same question, scores both and names the better one. It can judge a second time with the order swapped, to see if the winner holds.",
        result:
          "It agreed with 72% of the human votes on 30 public pairs of answers. That is a small check: the true figure could be anywhere from 54% to 85%.",
        catch: "Its scores are good for comparing two answers. They are not marks out of ten that mean something on their own.",
      }}
      steps={[
        "Give it a question and two answers. This one is about a pain in the chest: one answer says to get help now, the other to stretch.",
        "Switch on the swap, so that it judges twice and reads the answers in the other order the second time.",
        "Press Compare. It takes about a second.",
        "A wins both times, by 1.00 and by 0.89 on a scale from -1 to +1, so the order did not decide it.",
        "It says why, with a score and a sentence for each answer.",
      ]}
      shows="A recording of the hosted demo, with the live model answering. The example is one of the demo's own and an easy one: it shows how the judge is used, not how good it is."
      scene={<Longer />}
      how={{
        plain: (
          <>
            <p>
              Think of a wine tasting. If the same glass always comes first, you no longer know whether people like the wine or the first sip. So the glasses
              are swapped and everyone tastes again. This does the same with two answers.
            </p>
            <p>
              The judge is a large AI model. It gets the question, both answers and what to look for, such as how helpful they are, and has to give a number for
              each. If the numbers and its words disagree, the numbers win.
            </p>
            <p>
              It also warns when something looks off: the winner changed with the order, the longer answer won by being long, or one of the answers tries to
              talk the judge into a good mark. A warning never changes a score. It tells you to look twice.
            </p>
          </>
        ),
        deep: (
          <>
            <Figure caption="A pairwise judgment with order swapping on. The two judge calls run in parallel, through Groq, Ollama or any OpenAI-compatible API behind one interface.">
              <Diagram
                spec={flow}
                title="LLM-as-Judge pairwise flow"
                description="Two outputs, with the task and criteria, are validated and scanned for six injection patterns. The judge is then called twice in parallel, once with output A first and once with output B first. Both responses are parsed against a schema with one repair retry, the verdicts are merged and a flag is raised if the winner changes with the order, and the verdict with its warnings is returned through the library, CLI, API or dashboard."
              />
            </Figure>
            <p>
              Six evaluation modes share the engine: pairwise, pointwise, reference-based, ranking, RAG faithfulness and agent trajectories. Every provider
              implements one protocol, so the judge does not know whether it is talking to Groq, a local Ollama model or a mock in the tests. Datasets run
              through a checkpointed JSONL runner, and experiments can be stored in SQLite or Postgres and compared.
            </p>
            <p>A few principles hold across the codebase:</p>
            <ul>
              <li>
                <strong>Numbers override words.</strong> Winners are recomputed from the parsed scores. If the judge writes that A is better but scores B
                higher, B wins.
              </li>
              <li>
                <strong>Warnings never change scores.</strong> A suspected bias is reported beside the verdict, so a reader can see both.
              </li>
              <li>
                <strong>No silent fallback.</strong> Switching to another provider after a failure is opt-in, because a verdict from a different judge is a
                different measurement.
              </li>
            </ul>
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
                  <td>The winner differs between the two orders. Only when order swapping is on, which it is not by default.</td>
                </tr>
                <tr>
                  <th scope="row">Verbosity</th>
                  <td>The longer output won and is at least twice as long, by word count.</td>
                </tr>
                <tr>
                  <th scope="row">Self-preference</th>
                  <td>The judge&apos;s model family name matches a candidate&apos;s, when the caller supplies the candidates&apos; model names.</td>
                </tr>
                <tr>
                  <th scope="row">Injection</th>
                  <td>One of six regular expressions matches, such as text telling the judge to ignore its instructions or to award a score.</td>
                </tr>
              </tbody>
            </DataTable>
            <p>
              Only the position check measures the judge&apos;s behaviour. The other three are heuristics that point to results worth a second look, and an
              injection that avoids the patterns is not flagged.
            </p>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              I took 30 pairs of answers that experts had already voted on and let the judge vote too. It agreed with 72% of their votes, where always giving
              the most common vote would have matched 49%. Thirty pairs are few, so read it as promising and not as proven.
            </p>
            <p>
              Two people looking at the same pair agreed with each other about two times in three. So even the humans are not sure, which is a comfort to the
              machine and to nobody else.
            </p>
          </>
        ),
        deep: (
          <>
            <p>
              The pairs are a fixed random sample of first turns from MT-Bench&apos;s human judgments. The default judge, gpt-oss-120b on Groq, read each pair
              in both orders, and its verdicts were compared with 57 expert votes:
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
              The two rows are not a ranking, because their intervals overlap widely. Always giving the most common vote would match 49.1% of the votes, and on
              the 15 pairs with several votes two people agreed with each other 65.6% of the time (40.7% to 84.1%). Swapping the answers changed the verdict on
              one pair of the 30 (3.3%, 0.6% to 17.0%). Where both sides picked a winner, the judge chose the longer answer in 65.3% of the votes and people in
              63.3%, a gap too uncertain to rule a length bias in or out.
            </p>
            <p>
              MT-Bench is public and dates from 2023, so the judge&apos;s model may have seen it in training, and agreement on general chat answers does not
              carry over to another task. The repository&apos;s validate command measures the same things on anyone&apos;s own labelled pairs.
            </p>
            <p>The engineering has been measured more thoroughly:</p>
            <ul>
              <li>929 tests pass in CI on Python 3.11, 3.12, 3.13 and 3.14, with 11 more in a Postgres job.</li>
              <li>Line coverage of the library package is 98%; the Streamlit dashboard, about 3,200 lines, is not counted.</li>
              <li>The judging machinery adds 0.19 ms per judgment at the median, and a live judgment takes about a second, almost all of it the model.</li>
            </ul>
          </>
        ),
      }}
      limits={
        <ul>
          <li>It has been checked against people on general chat answers only. On medical or legal text, for example, nobody knows yet, me included.</li>
          <li>It can point at a bias, but it cannot remove one. The swap is off unless you switch it on.</li>
          <li>The online demo has a limit per visit and per day, because the model behind it is not free.</li>
          <li>Next: more of the 906 pairs with public votes. At about 50 a day on the free plan, that is patience rather than science.</li>
        </ul>
      }
    />
  );
}
