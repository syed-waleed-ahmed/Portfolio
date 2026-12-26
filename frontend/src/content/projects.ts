// The six projects, in page order. Each has a case study at /work/<slug>/
// (src/case-studies/<slug>.tsx); this file holds what the home page and the
// structured data need.
//
// Rules, held by test/content.test.ts:
// - `evidence` is the measured result with its caveat in the same sentence.
//   It never states a figure the project's own repository or report does not.
// - Test counts are not results. They may appear in a case study's
//   reliability section, never as a project's headline.
// - A project has a public repository or says why it does not.

type ProjectSource = { kind: "public"; repository: string } | { kind: "private"; note: string };

export interface Project {
  slug: string;
  title: string;
  // What it is, in a phrase.
  subtitle: string;
  // What it does, for a reader who has never written code.
  plain: string;
  context: string;
  // When it was worked on, from its repository's history: most projects began
  // as smaller versions and were rebuilt into deployed services in Nov 2026.
  period: string;
  // Two sentences at most: the problem and the approach.
  summary: string;
  // The core flow, in order, as short steps. Rendered as a pipeline strip.
  pipeline: string[];
  // The one engineering decision worth asking about in an interview.
  decision: string;
  // The measured result, with its caveat.
  evidence: string;
  stack: string[];
  // For the structured data.
  languages: string[];
  // The day its case study went live, from this repository's history.
  published: string;
  // The day what its case study says last changed: copy, figures, tables or
  // diagrams, in src/case-studies/<slug>.tsx or in this entry. A reformat or
  // a refactor that changes nothing a reader sees leaves it. The sitemap's
  // lastmod and the article's dateModified read it.
  updated: string;
  source: ProjectSource;
  demo?: string;
}

export const projects: Project[] = [
  {
    slug: "remindrai",
    title: "RemindrAI",
    subtitle: "an embeddable, multi-tenant reminder and messaging capability",
    plain: "Tell a chatbot to remind you of something, and the reminder reaches you on the day, by email, WhatsApp, Telegram or Discord.",
    context: "Master's thesis, MemorAIz S.r.l.",
    period: "Feb - Sep 2026",
    summary:
      "Chat apps embed RemindrAI instead of building their own scheduler. An agent turns a message into a reminder, and a delivery loop sends it by Email, WhatsApp, Telegram or Discord. It retries what failed and skips any channel already recorded as sent.",
    pipeline: [
      "Chat message",
      "Agent tool call",
      "Tenant API",
      "Reminder row",
      "Atomic claim when due",
      "Channel adapter",
      "Email, WhatsApp, Telegram, Discord",
    ],
    decision:
      "The model never decides who the user is. The tenant comes from the API key and the user from the host app's session, so a prompt injection cannot reach another user's reminders.",
    evidence:
      "I wrote 92 cases to evaluate the agent, and they caught real regressions, including a prompt edit that dropped one model from 17 to 12 of 18 conversation and correction runs. In a local benchmark, claiming 100 due reminders took a median of 7.5 ms with 1K pending and 11.1 ms with 100K.",
    stack: ["TypeScript", "Next.js", "Vercel AI SDK", "Mastra", "Turso / libSQL", "Upstash QStash"],
    languages: ["TypeScript"],
    published: "2026-11-26",
    updated: "2026-12-26",
    source: { kind: "private", note: "Private repository, property of MemorAIz S.r.l." },
  },
  {
    slug: "self-correcting-rag",
    title: "Self-Correcting RAG",
    subtitle: "hybrid retrieval with a relevance filter and a grounding check",
    plain: "Ask a question about your documents. It answers from what they say, and checks its answer against them before you see it.",
    context: "Independent project",
    period: "Nov 2025 to Jul 2026; rebuilt Nov 2026",
    summary:
      "A question-answering service that combines BM25 and vector search, drops off-topic passages with an LLM filter, and grades each answer against its sources before returning it, allowing one correction if the grade is low.",
    pipeline: ["Question", "BM25 + vector search", "Rank fusion", "Relevance filter", "Answer", "Grounding check", "One correction"],
    decision:
      "Embeddings run on ONNX instead of torch: half the peak memory (211 against 428 MB) and a quarter of the query time (3.0 against 12.3 ms), with identical vectors. The service peaks at 210 MB in a 512 MB free-tier container.",
    evidence:
      "Local load tests reached 300 simulated users with no failures, with the model stubbed. On the 60 questions I wrote, hybrid search was never worse than dense on recall, but it gained only two questions, with an interval that includes zero. On eight answerable questions, self-correction changed no outcome and used 2.6 times the tokens.",
    stack: ["Python", "FastAPI", "PostgreSQL / pgvector", "Next.js", "Prometheus"],
    languages: ["Python", "TypeScript"],
    published: "2026-11-26",
    updated: "2026-12-26",
    source: { kind: "public", repository: "https://github.com/syed-waleed-ahmed/Self-Correcting-RAG" },
    demo: "https://scrag-web.onrender.com/",
  },
  {
    slug: "llm-as-judge",
    title: "LLM-as-Judge",
    subtitle: "an evaluation library for LLM outputs",
    plain: "Give it two answers from an AI and it says which one is better. It asks twice, with their order swapped, to catch a biased verdict.",
    context: "Independent project",
    period: "Nov 2025 to Jul 2026; rebuilt Nov 2026",
    summary:
      "A Python library, CLI, REST API and dashboard that use an LLM to grade LLM outputs. It compares two answers, scores one or ranks several. It can also grade an answer against a reference, a RAG answer against its sources, or the steps an agent took.",
    pipeline: ["Outputs to compare", "Judge prompt, both orders", "Parsed scores", "Bias heuristics", "Report, API or dashboard"],
    decision:
      "A pair can be judged in both orders, in parallel, and a winner that changes with the order is flagged, because LLM judges favour whichever answer they read first. The numbers in a verdict always override the judge's prose.",
    evidence:
      "It is on PyPI, and its tests cover 98% of the library's lines. The default judge matched 72% of human votes, but on only 30 public pairs (95% interval 54% to 85%). Apart from the order check, the bias flags are heuristics.",
    stack: ["Python", "Pydantic", "FastAPI", "Streamlit", "Groq / Ollama"],
    languages: ["Python"],
    published: "2026-11-26",
    updated: "2026-12-26",
    source: { kind: "public", repository: "https://github.com/syed-waleed-ahmed/LLM-as-Judge" },
    demo: "https://llm-as-judge.streamlit.app/",
  },
  {
    slug: "fastapi-niche-assistant",
    title: "FastAPI Niche Assistant",
    subtitle: "a fine-tuned small model served on CPU",
    plain: "A small AI model I trained to answer questions about one programming tool, FastAPI, and made light enough to run without a graphics card.",
    context: "Independent project",
    period: "Nov 2025 to Jul 2026; rebuilt Nov 2026",
    summary:
      "Qwen2.5-Coder-1.5B fine-tuned with LoRA to answer FastAPI questions, quantized to a 1 GB GGUF and served by llama.cpp on CPU behind an OpenAI-compatible streaming API, with a Cloudflare Worker in front.",
    pipeline: ["Q&A pairs", "LoRA fine-tune", "Merge", "GGUF quantization", "llama.cpp on Cloud Run", "Worker at the edge"],
    decision:
      "Two evaluation gates decide a release: a fine-tune must beat its own base model, and a new release may fall at most 0.02 below the deployed one, re-scored on the same machine.",
    evidence:
      "On 108 held-out items the fine-tune beat its untuned base model by 0.096 (95% CI 0.051 to 0.141, paired bootstrap; 0.114 with the training run's scorer). The score mixes keyword recall, code that parses and ROUGE-L. A model helped draft both the training and the evaluation data, and no human has graded the answers.",
    stack: ["Python", "LoRA / PEFT", "llama.cpp", "FastAPI", "Cloudflare Workers"],
    languages: ["Python", "TypeScript"],
    published: "2026-11-26",
    updated: "2026-12-26",
    source: { kind: "public", repository: "https://github.com/syed-waleed-ahmed/Niche-Finetuned-Model" },
    demo: "https://fastapi-assistant-edge.fastapi-assistant-edge.workers.dev/",
  },
  {
    slug: "ai-workflow-assistant",
    title: "AI Workflow Assistant",
    subtitle: "a data analyst for spreadsheets",
    plain: "Upload a spreadsheet and ask a question in your own words. You get charts and findings, with the numbers checked against your data.",
    context: "Independent project",
    period: "Nov 2025; rebuilt Nov 2026",
    summary:
      "Upload a CSV or Excel file, ask a question in plain language, and get a report with metrics, charts and findings. A LangGraph agent plans the analysis and calls deterministic pandas tools. Nothing the model writes is run as code.",
    pipeline: ["Spreadsheet", "Profile", "Agent plans", "pandas tools", "Draft report", "Number check", "Report"],
    decision:
      "The model never writes code that runs. It picks from a fixed set of tested pandas tools, and every number in the report's findings is checked against the values those tools computed.",
    evidence:
      "Asking for another user's data returns a 404 on all 14 tested routes, and calculated columns accept only arithmetic, tested against about 30 injection payloads. Every figure in a report's findings is traced to a computed value or flagged. I have not measured how often the reports are right.",
    stack: ["Python", "LangGraph", "FastAPI", "Next.js", "PostgreSQL"],
    languages: ["Python", "TypeScript"],
    published: "2026-11-26",
    updated: "2026-12-26",
    source: { kind: "public", repository: "https://github.com/syed-waleed-ahmed/AI-Workflow-Assistant" },
    demo: "https://ai-workflow-assistant-app.vercel.app",
  },
  {
    slug: "multi-agent-research-team",
    title: "Multi-Agent Research Team",
    subtitle: "a three-stage research pipeline with live progress",
    plain: "Three AI agents share a job: one searches the web, one writes code examples, and one puts the report together with its sources.",
    context: "Independent project",
    period: "Nov 2025 to Jul 2026; rebuilt Nov 2026",
    summary:
      "Three CrewAI agents research a topic on the web, write code examples and assemble a cited Markdown report, while the browser streams every search, retry and provider fallback as it happens.",
    pipeline: ["Topic", "Research agent", "Coding agent", "Manager agent", "Link check", "Cited report"],
    decision:
      "The three stages run in a fixed order, and no agent delegates to another. Web search is the only tool, so cost and behaviour stay bounded, and a stage can re-run on a fallback model when a provider rate-limits it.",
    evidence:
      "When a provider rate-limits a stage, it backs off and then re-runs on a fallback model. Every link in a report is checked against the URLs the search returned, and unmatched ones are flagged. On twelve topics the reports were no better than a single agent's, and code examples are parsed but never run.",
    stack: ["Python", "CrewAI", "LiteLLM", "FastAPI", "React"],
    languages: ["Python", "TypeScript"],
    published: "2026-11-26",
    updated: "2026-12-26",
    source: { kind: "public", repository: "https://github.com/syed-waleed-ahmed/Multi-Agent-Research-Team" },
    demo: "https://multi-agent-research-team-aasz.onrender.com",
  },
];

export const projectBySlug = (slug: string) => projects.find((project) => project.slug === slug);
