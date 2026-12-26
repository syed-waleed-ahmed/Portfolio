import CaseStudy from "@/components/case-study/CaseStudy";
import Rounded from "@/components/case-study/Rounded";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, MODEL_CARD.md, docs/architecture
// (DECISIONS.md, REQUEST_LIFECYCLE.md, MODEL_PIPELINE.md), evaluation.py,
// eval/baseline.json at three commits, and the Gate 1 per-item reports of
// training run 43622001406, from which the paired bootstrap intervals are
// computed.
const project = projectBySlug("fastapi-niche-assistant")!;

const pipeline: DiagramSpec = {
  width: 920,
  height: 400,
  nodes: [
    { id: "data", label: "502 Q&A pairs", note: "train; 108 held out", x: 110, y: 60, kind: "store" },
    { id: "train", label: "LoRA fine-tune", note: "Kaggle T4, fp16", x: 340, y: 60 },
    { id: "gate1", label: "Gate 1", note: "beats its base model", x: 570, y: 60 },
    { id: "gguf", label: "Merge, quantize", note: "Q4_K_M GGUF, 1 GB", x: 800, y: 60, width: 190 },
    { id: "hub", label: "Hugging Face Hub", note: "pinned, copied to GitHub", x: 800, y: 190, width: 200, kind: "external" },
    { id: "gate2", label: "Gate 2", note: "within 0.02 of live", x: 500, y: 190 },
    { id: "client", label: "Client", note: "OpenAI-compatible API", x: 110, y: 330, kind: "actor" },
    { id: "edge", label: "Cloudflare Worker", note: "limits, cache, failover", x: 360, y: 330, width: 190 },
    { id: "origin", label: "Cloud Run origin", note: "FastAPI + llama.cpp, CPU", x: 680, y: 330, width: 200 },
  ],
  edges: [
    { from: "data", to: "train" },
    { from: "train", to: "gate1" },
    { from: "gate1", to: "gguf" },
    { from: "gguf", to: "hub" },
    { from: "hub", to: "gate2", label: "candidate", labelOffset: [0, -10] },
    { from: "gate2", to: "origin", label: "release PR", labelOffset: [44, 4] },
    { from: "client", to: "edge", both: true },
    { from: "edge", to: "origin", label: "origin secret", both: true },
    { from: "origin", to: "hub", label: "weights at boot", dashed: true, labelOffset: [56, 12] },
  ],
};

const COMPARISONS = [
  {
    what: "Fine-tune vs untuned base Qwen",
    backend: "transformers fp16",
    a: "0.672",
    b: "0.558",
    delta: "+0.114",
    ci: "0.069 to 0.160",
    items: "84 better, 24 worse",
  },
  {
    what: "Qwen fine-tune vs TinyLlama fine-tune",
    backend: "llama.cpp, CI",
    a: "0.666",
    b: "0.546",
    delta: "+0.120",
    ci: "0.080 to 0.160",
    items: "80 better, 28 worse",
  },
  { what: "Base TinyLlama with vs without retrieval", backend: "laptop", a: "0.400", b: "0.410", delta: "-0.010", ci: "-0.056 to +0.036", items: "" },
];

const COMPONENTS = [
  { metric: "Keyword recall", ft: "0.711", base: "0.622", ci: "+0.090 (0.022 to 0.161)" },
  { metric: "Code that parses", ft: "0.856", base: "0.721", ci: "+0.135 (0.039 to 0.231)" },
  { metric: "ROUGE-L", ft: "0.455", base: "0.345", ci: "+0.110 (0.091 to 0.129)" },
];

export default function FastApiNicheAssistantCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Sole author of the training pipeline, evaluation and service, and curator of the training data."
      glance={{
        problem:
          "The AI models that are best at code are big, and big models need expensive machines. I wanted to know how far a small one gets if it has to know only one subject.",
        does: "You ask how to do something in FastAPI, a tool for building web services, and it writes a short answer with the code. It learned that from 502 questions with their answers.",
        result:
          "On 81 of 108 questions it had not seen, it did better than the same model without the training. A program gave the marks, and no person has graded the answers.",
        catch: "It is slow, and it can be wrong and sound sure of itself. Take an answer as a draft, for somebody who can read the code.",
      }}
      steps={[
        "Ask how to do something in FastAPI. This one wants to know how to get a whole number out of a web address.",
        "A small model writes the answer word by word, on a plain processor with no graphics card.",
        "The answer comes with the code, and a button copies it.",
        "Under it stands what it took: 8.7 seconds to read 68 tokens, which are pieces of words, and to write 75 of them, at 10.4 a second.",
      ]}
      shows="A recording of the hosted demo, with the live model answering. The waiting is played about 1.7 times faster than it was. This answer is right, but it is one answer: it shows how the assistant is used, not how often it is right."
      scene={<Rounded />}
      how={{
        plain: (
          <>
            <p>
              I did not build a model from nothing. I took a small one that could already write code and gave it lessons in FastAPI. It is how a driver becomes
              a taxi driver: the driving is there, and what is left to learn is one city. The lessons took about 28 minutes on a graphics card that Kaggle lends
              for free. Answering needs none.
            </p>
            <p>
              Before a new version goes online it sits two exams. In the first it has to beat the model it was made from, or the lessons were for nothing. In
              the second it meets the version that is online now, and it may score at most 0.02 lower, on a scale from 0 to 1.
            </p>
            <p>
              An ordinary processor is cheap and not in a hurry, so there is a queue. A question that is too long is turned away before it can do any harm, and
              when the queue is full you are told when to come back.
            </p>
          </>
        ),
        deep: (
          <>
            <Figure caption="Training and release (top) and serving (bottom). A model reaches production only through both gates and a release pull request.">
              <Diagram
                spec={pipeline}
                title="FastAPI Niche Assistant pipeline"
                description="502 question and answer pairs train a LoRA fine-tune on a Kaggle T4. Gate 1 requires it to beat its base model; it is then merged, quantized to a 1 GB Q4_K_M GGUF and pushed to the Hugging Face Hub, pinned and checksummed. Gate 2 requires the candidate to score within 0.02 of the live model, and a release pull request deploys it. At serving time a client calls an OpenAI-compatible API through a Cloudflare Worker that rate-limits, caches and fails over, and the Worker calls a Cloud Run origin running FastAPI and llama.cpp on CPU, which downloads the weights at boot from a copy in a GitHub release, or from the Hub if that copy fails, and checks their SHA-256 either way."
              />
            </Figure>
            <ul>
              <li>
                <strong>Training.</strong> LoRA rank 16, alpha 32, on all attention and MLP projections: 18.5M trainable parameters, 1.2% of the model. Three
                epochs with completion-only loss.
              </li>
              <li>
                <strong>Gates.</strong> Gate 1 runs on Kaggle and requires the fine-tune to beat its own base model by at least 0.005. Gate 2 runs in CI, with
                the deployed model re-scored on the same runner. A release can be slightly worse than the one it replaces: the gate only stops larger
                regressions.
              </li>
              <li>
                <strong>Serving.</strong> 2 vCPU and 4 GiB, scaling to zero. Admission control counts tokens before a request is accepted, so an over-long
                prompt gets a 400 rather than a crash, and a full queue gets a 429 with Retry-After.
              </li>
              <li>
                <strong>Edge.</strong> The Worker allow-lists routes, caps bodies at 64 KiB, rate-limits per key, caches answers for verified keys, and is the
                only caller the origin accepts.
              </li>
            </ul>
            <h3>Decisions and trade-offs</h3>
            <ul>
              <li>
                <strong>CPU and a 4-bit model instead of a GPU.</strong> The service is free to run but slow to answer. About 7.6 tokens a second is acceptable
                for a documentation assistant, though not for a chat.
              </li>
              <li>
                <strong>Weights downloaded at boot.</strong> The model is 1 GB and the free container registry holds 0.5 GB, so the weights are not in the
                image. The service first tries a copy in a GitHub release, because the Hub limits downloads per IP address and Cloud Run&apos;s are shared, and
                then the Hub itself at a pinned tag. Weights whose checksum does not match are refused.
              </li>
              <li>
                <strong>The instance limit is the spend limit.</strong> With one instance at most, the bill has a ceiling. A budget alert would only send a
                message.
              </li>
              <li>
                <strong>HTTP/2 to the origin.</strong> Under HTTP/1.1 a client that gave up left its generation running and blocked the next request for a
                minute; with HTTP/2 the disconnect reaches the app, and the request behind an abandoned one was answered in 1.3 s instead of 59.8 s.
              </li>
              <li>
                <strong>Rate limiting that degrades instead of failing open.</strong> If the shared limiter is unreachable, the Worker falls back to
                per-instance limits, so requests are still limited.
              </li>
            </ul>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              I kept 108 questions out of the lessons and put them to both models, the trained one and the one it was made from. On a scale from 0 to 1 the
              trained one scored 0.096 higher on average, and with so few questions the true gain could be anywhere from 0.051 to 0.141.
            </p>
            <p>
              The marks come from a program. It looks for the words that should be there, checks that the code is written correctly and compares the answer with
              a model answer. It does not run the code, and it cannot tell good advice from advice that only sounds good. Neither can most of the internet.
            </p>
            <p>
              The exam was also set by the school. The questions come from the same process as the lessons, partly drafted by AI agents, so a stranger&apos;s
              questions may well be harder.
            </p>
          </>
        ),
        deep: (
          <>
            <p>
              The 502 training pairs and 108 held-out items cover 41 topics, and 104 of the held-out items have code in the reference answer. The pairs are
              partly hand-written and partly drafted from the FastAPI documentation; the files do not record which rows were drafted. Overlap was checked
              lexically, which removed four near-duplicates, but semantic leakage was not checked.
            </p>
            <p>
              Each answer is scored on the share of required keywords it contains, the share of its Python blocks that parse, and ROUGE-L against the reference,
              and the composite is their mean. It rewards answers that look like the reference.
            </p>
            <h3>The measurements</h3>
            <DataTable caption="Composite score on the 108 held-out items, with paired bootstrap intervals (10,000 resamples)">
              <thead>
                <tr>
                  <th scope="col">Comparison</th>
                  <th scope="col">Backend</th>
                  <th scope="col" className="num">
                    First
                  </th>
                  <th scope="col" className="num">
                    Second
                  </th>
                  <th scope="col" className="num">
                    Difference (95% CI)
                  </th>
                  <th scope="col">Items</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISONS.map((row) => (
                  <tr key={row.what}>
                    <th scope="row">{row.what}</th>
                    <td>{row.backend}</td>
                    <td className="num">{row.a}</td>
                    <td className="num">{row.b}</td>
                    <td className="num">
                      {row.delta} ({row.ci})
                    </td>
                    <td>{row.items}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p>
              The first row says whether fine-tuning helped, because the base model, the backend and the items are the same. The second is the comparison the
              deployed releases were judged on, and it mixes three changes at once (a stronger base model, 151 more training rows and LoRA on the MLP layers),
              so it cannot be credited to any one of them. The third is a negative result: adding retrieval to the base TinyLlama made no measurable difference.
            </p>
            <DataTable caption="The fine-tune against its base, by component (transformers fp16)">
              <thead>
                <tr>
                  <th scope="col">Component</th>
                  <th scope="col" className="num">
                    Fine-tune
                  </th>
                  <th scope="col" className="num">
                    Base
                  </th>
                  <th scope="col" className="num">
                    Difference (95% CI)
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPONENTS.map((row) => (
                  <tr key={row.metric}>
                    <th scope="row">{row.metric}</th>
                    <td className="num">{row.ft}</td>
                    <td className="num">{row.base}</td>
                    <td className="num">{row.ci}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p>
              Both tables use the scorer each run was scored with. The current scorer pairs code fences and reads code inside numbered lists, which raises the
              base model&apos;s code validity on these answers. Re-scored with it, the fine-tune beats its base by the 0.096 given above (81 items better, 27
              worse), retrieval changes the composite by -0.007, and the code-validity gain is 0.077 with an interval from -0.019 to 0.173, so that one gain is
              no longer clear on its own.
            </p>
            <p>
              Quantization cost nothing measurable: the 4-bit model on llama.cpp scored 0.005 below the fp16 model, with an interval from -0.046 to +0.035,
              though the two ran on different hardware. The intervals cover sampling of the 108 items only; there was one training run, so the spread between
              seeds is unknown.
            </p>
            <h3>Where it fails</h3>
            <p>
              Live, it has described a header as a query parameter and over-complicated a 201 response. Earlier releases invented arguments that do not exist,
              and some answers still use the deprecated startup event. The weakest topics are logging, deployment and rate limiting; the strongest gains over
              the previous release were in security and websockets.
            </p>
          </>
        ),
      }}
      limits={
        <ul>
          <li>Wrong answers that sound sure are still common in a model of this size. The README says to check them, and so do I.</li>
          <li>It takes its time. Besides the answer in the film I timed two others on the live service, and they took 14 and 26 seconds.</li>
          <li>It was trained once. Training has some luck in it, and I have not measured how much of the gain is that.</li>
          <li>Spare servers are set up in the configuration but have never been deployed. For now, when it is down, it is down.</li>
          <li>Next: grade a sample of answers by hand, run the code in them, and train a second time to see whether the gain is still there.</li>
        </ul>
      }
    />
  );
}
