import CaseStudy from "@/components/case-study/CaseStudy";
import Homework from "@/components/case-study/Homework";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, docs/evaluation.md, docs/load-testing.md,
// docs/threat-model.md and ADRs 0001-0011, and a re-run of its retrieval
// evaluation on 2026-11-25 that reproduced every published figure.
const project = projectBySlug("self-correcting-rag")!;

const system: DiagramSpec = {
  width: 900,
  height: 410,
  nodes: [
    { id: "client", label: "Web UI, CLI", note: "static site, terminal", x: 110, y: 60, kind: "actor" },
    { id: "api", label: "FastAPI service", note: "Render Free, Frankfurt", x: 380, y: 60, width: 190 },
    { id: "pg", label: "Postgres + pgvector", note: "Neon: sessions, uploads", x: 720, y: 60, width: 210, kind: "store" },
    { id: "index", label: "Vector index", note: "NumPy, built into image", x: 110, y: 200, kind: "store" },
    { id: "retriever", label: "Hybrid retriever", note: "BM25 + dense, RRF", x: 380, y: 200, width: 190 },
    { id: "guard", label: "Relevance filter", note: "LLM scores each chunk", x: 720, y: 200, width: 210 },
    { id: "eval", label: "Grounding evaluator", note: "LLM grades the answer", x: 380, y: 340, width: 190 },
    { id: "gen", label: "Generator", note: "LLM answers from chunks", x: 720, y: 340, width: 210 },
  ],
  edges: [
    { from: "client", to: "api", label: "question", both: true },
    { from: "api", to: "pg", label: "optional", both: true, dashed: true },
    { from: "api", to: "retriever", label: "query", labelOffset: [32, 4] },
    { from: "retriever", to: "index", label: "dense top 20", both: true },
    { from: "retriever", to: "guard", label: "fused top 5" },
    { from: "guard", to: "gen", label: "kept chunks", labelOffset: [48, 4] },
    { from: "gen", to: "eval", label: "draft", labelOffset: [0, -10] },
    { from: "eval", to: "gen", label: "critique, one retry", curve: 70, labelOffset: [0, 14], dashed: true },
  ],
};

const RETRIEVAL = [
  { k: "3", mode: "dense", recall: "0.950", hit: "0.967", mrr: "0.939", ndcg: "0.932" },
  { k: "3", mode: "hybrid", recall: "0.950", hit: "0.967", mrr: "0.958", ndcg: "0.946" },
  { k: "5", mode: "dense", recall: "0.967", hit: "0.983", mrr: "0.943", ndcg: "0.939" },
  { k: "5", mode: "hybrid", recall: "0.992", hit: "1.000", mrr: "0.966", ndcg: "0.965" },
];

const BOOTSTRAP = [
  { metric: "Recall@5", delta: "+0.025", ci: "0.000 to +0.067", split: "2 better, 0 worse" },
  { metric: "MRR@5", delta: "+0.023", ci: "-0.010 to +0.061", split: "4 better, 2 worse" },
  { metric: "nDCG@5", delta: "+0.026", ci: "-0.003 to +0.059", split: "5 better, 2 worse" },
  { metric: "MRR@3", delta: "+0.019", ci: "-0.014 to +0.056", split: "3 better, 1 worse" },
];

const ANSWERS = [
  { mode: "Baseline (dense)", tokens: "688", latency: "441" },
  { mode: "Hybrid", tokens: "696", latency: "431" },
  { mode: "Self-correcting", tokens: "1,797", latency: "1,145" },
  { mode: "Agent with tools", tokens: "1,924", latency: "869" },
];

export default function SelfCorrectingRagCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Sole author: design, implementation, evaluation and deployment."
      glance={{
        problem: "Ask an AI about your documents and it sometimes misses the page with the answer. It answers anyway, just as smoothly.",
        does: "It searches twice, once by word and once by meaning, and drops the passages that are off topic. Then it marks its own answer against the rest, and a low mark earns it one more try.",
        result:
          "On 60 questions I wrote myself, the search found a document with the answer every time. The second try never made a difference: in the eight answers I measured, the first one always passed, and the checking made an answer take about 2.6 times as long.",
        catch: "The AI that gives the mark is the same one that wrote the answer. So the mark is a hint, not a guarantee.",
      }}
      steps={[
        'Ask the documents a question: here it is "When does the pipeline correct its own answer?", put to the sample documents of the demo.',
        "It finds the passages that matter: 5 of them in 6 ms, and the filter that drops what is off topic keeps all 5.",
        "It writes an answer in 357 ms, then marks its own homework: 1.00, which is full marks, so it passes.",
        "You get the answer with its mark and the reason for it, after 3 calls to the model and 1.0 s in all.",
      ]}
      shows="A recording of the hosted demo, with the live model answering. No correction was needed in this run, so you do not see one. The mark comes from a model, and the app itself calls it a hint and not a verification."
      scene={<Homework />}
      how={{
        plain: (
          <>
            <p>
              Think of an open-book exam. A student who answers from memory sounds just as sure as one who found the page. So this one has to find the page
              first, and is marked against it afterwards.
            </p>
            <p>
              It looks twice: once for the words you used and once for their meaning, because the page you need may say &quot;price&quot; where you said
              &quot;cost&quot;. The five passages that do best over the two searches go on.
            </p>
            <p>
              From there one AI model does three jobs. It throws out the passages that are off topic, writes an answer from the rest, then reads that answer
              beside its sources and gives it a mark. If the mark is low, it gets the answer back with remarks and writes it again. Once. After that it would
              only be arguing with itself.
            </p>
          </>
        ),
        deep: (
          <>
            <Figure caption="The query path. The three LLM stages all call one Groq model; Postgres is optional and holds only per-session data.">
              <Diagram
                spec={system}
                title="Self-Correcting RAG architecture"
                description="A web UI or CLI sends a question to a FastAPI service, which can use an optional Postgres with pgvector for sessions and uploads. The service passes the query to a hybrid retriever that combines BM25 with dense search over a NumPy vector index and fuses the results by reciprocal rank. The top five chunks go to a relevance filter, the kept chunks to a generator, and the draft answer to a grounding evaluator, which can send a critique back to the generator for one retry."
              />
            </Figure>
            <ul>
              <li>
                <strong>Retrieval.</strong> Dense cosine search and a BM25 implementation written from scratch each return their top 20; reciprocal rank fusion
                merges them and keeps five.
              </li>
              <li>
                <strong>Relevance filter.</strong> One batched LLM call scores every chunk and keeps those at 0.3 or above. It fails open: unscored chunks are
                kept, and if it drops everything the raw retrieval is used.
              </li>
              <li>
                <strong>Generate and evaluate.</strong> The evaluator scores the draft. At 0.7 or above it is returned; otherwise the generator gets its
                previous answer and the critique for one more attempt, and the better of the two is returned.
              </li>
              <li>
                <strong>Agent mode.</strong> A planner with tools (search, a calculator, read-only SQL, an allow-listed web fetch and an approval-gated
                re-index) for questions retrieval alone cannot answer.
              </li>
            </ul>
            <h3>Decisions and trade-offs</h3>
            <ul>
              <li>
                <strong>ONNX embeddings instead of torch.</strong> The same MiniLM model through fastembed peaked at 211 MB of memory instead of 428 MB and
                answered in 3.0 ms instead of 12.3 ms per query, with identical vectors. In CI the deployed 296 MB image peaks at 210 MB inside the free
                tier&apos;s 512 MB.
              </li>
              <li>
                <strong>An exact scan per session instead of an HNSW index.</strong> An approximate index can silently return fewer than k results when a filter
                removes most candidates; with per-session uploads that small, exact search is both correct and fast enough.
              </li>
              <li>
                <strong>Streaming progress per stage, not answer tokens.</strong> The answer is graded before it is shown, so streaming tokens would show text
                that might be replaced. The UI streams which stage is running instead.
              </li>
              <li>
                <strong>No Redis.</strong> Rate limits and budgets live in process, and in Postgres when configured, because a hosted cache on a free tier is a
                cost risk. The price is that limits reset on restart.
              </li>
            </ul>
            <p>
              On the same free-tier hosting it also has per-client token buckets, a daily budget, Prometheus metrics, optional OpenTelemetry and a STRIDE threat
              model.
            </p>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              I wrote 60 questions about 16 documents that I had also written. Searching by word and by meaning together never found less than searching by
              meaning alone, and it found more on two questions. Two is a small win, on questions I set myself.
            </p>
            <p>
              Then the part the project is named after. In the eight answers I measured, the first one always passed, so the second try never changed anything,
              and all the checking made an answer take about 2.6 times as long. It is a spare wheel. I have not had a puncture yet.
            </p>
            <p>
              What did help was reading more. The two hardest questions failed with three passages to read, and passed with five and both searches. And when I
              asked four things that the documents do not say, it admitted it four times out of four. Not everyone does.
            </p>
          </>
        ),
        deep: (
          <>
            <h3>Retrieval</h3>
            <p>
              The golden set has 25 lexical and 35 semantic questions over 29 chunks, with relevance labelled per document. The documents and the questions have
              the same author, so the absolute numbers are optimistic.
            </p>
            <DataTable caption="One deterministic run; re-running it on 2026-11-25 reproduced every figure">
              <thead>
                <tr>
                  <th scope="col">k</th>
                  <th scope="col">Mode</th>
                  <th scope="col" className="num">
                    Recall
                  </th>
                  <th scope="col" className="num">
                    Hit rate
                  </th>
                  <th scope="col" className="num">
                    MRR
                  </th>
                  <th scope="col" className="num">
                    nDCG
                  </th>
                </tr>
              </thead>
              <tbody>
                {RETRIEVAL.map((row) => (
                  <tr key={row.k + row.mode}>
                    <td>{row.k}</td>
                    <td>{row.mode}</td>
                    <td className="num">{row.recall}</td>
                    <td className="num">{row.hit}</td>
                    <td className="num">{row.mrr}</td>
                    <td className="num">{row.ndcg}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p>
              On average, hybrid wins at k=5. Question by question, the gain is smaller. A paired bootstrap over the 60 questions (10,000 resamples) gives these
              differences, hybrid minus dense:
            </p>
            <DataTable caption="Hybrid minus dense, with 95% bootstrap intervals">
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  <th scope="col" className="num">
                    Difference
                  </th>
                  <th scope="col" className="num">
                    95% interval
                  </th>
                  <th scope="col" className="num">
                    Questions
                  </th>
                </tr>
              </thead>
              <tbody>
                {BOOTSTRAP.map((row) => (
                  <tr key={row.metric}>
                    <th scope="row">{row.metric}</th>
                    <td className="num">{row.delta}</td>
                    <td className="num">{row.ci}</td>
                    <td className="num">{row.split}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p className="callout">
              Every estimate favours hybrid, but no interval excludes zero, and the recall gain is two questions; on MRR and nDCG hybrid was worse on two
              questions as well as better on others. Labels are per document, which flatters dense retrieval on one question: at k=5 it gets credit for a chunk
              from the right document that does not contain the answer. What I can say is that hybrid never did worse on recall and helped on lexical questions.
              The set is too small to say more.
            </p>
            <h3>Answers and self-correction</h3>
            <p>
              Eight answerable questions were run through each mode at k=3. Every mode passed all eight, with a judge score of 1.00 and full keyword coverage,
              so the comparison comes down to cost:
            </p>
            <DataTable caption="Mean per answer, eight questions, Groq">
              <thead>
                <tr>
                  <th scope="col">Mode</th>
                  <th scope="col" className="num">
                    Tokens
                  </th>
                  <th scope="col" className="num">
                    Latency (ms)
                  </th>
                </tr>
              </thead>
              <tbody>
                {ANSWERS.map((row) => (
                  <tr key={row.mode}>
                    <th scope="row">{row.mode}</th>
                    <td className="num">{row.tokens}</td>
                    <td className="num">{row.latency}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p>All that self-correction added here was a grounding check, at about 2.6 times the tokens and latency.</p>
            <ul>
              <li>
                On a small hard set, the two answerable hard questions failed at k=3 in both modes run there (dense baseline and self-correcting) and passed
                with hybrid retrieval at k=5. The bottleneck was retrieval. All four unanswerable questions were declined.
              </li>
              <li>
                The judge scored every answer 1.00, including refusals of questions that were answerable. It measures faithfulness and says nothing about
                completeness. It is also the same model as the generator, which flatters both.
              </li>
            </ul>
            <h3>Under load</h3>
            <p>
              Locust load tests replace the model with a 300 ms stand-in, so they measure the service, not Groq. Locally there were no failures at 20, 100 or
              300 users (9.6, 47.1 and 135.6 requests a second), with the knee between 100 and 300 users. On a CI runner limited to 0.1 CPU, two runs disagreed
              by a factor of 50 on search latency; pinning ONNX Runtime to one thread fixed it, taking the median from 990 ms to 7 ms. Cutting the embedding
              batch from 32 to 8 cut ingest memory from 232 MiB to 70 MiB extra.
            </p>
          </>
        ),
      }}
      limits={
        <ul>
          <li>My sample documents are tidy. What it does with messy ones that contradict each other, I have not tested.</li>
          <li>
            The mark says whether the answer follows from the passages, not whether it is complete. And I have not compared it with marks given by people.
          </li>
          <li>The filter that drops off-topic passages has never been tested on its own, so I do not know what it is worth.</li>
          <li>There is one AI provider behind it. When Groq is down, nobody writes the answers.</li>
          <li>
            Next: labels on passages instead of whole documents, questions written apart from the documents, the filter tested alone, and a judge from another
            family of models, so that the student stops marking the exam.
          </li>
        </ul>
      }
    />
  );
}
