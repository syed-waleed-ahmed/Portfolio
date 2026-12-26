import { projects } from "@/content/projects.ts";

// The words the portrait is set in: what this page's projects say about
// themselves, in page order. Each word also knows which part of the claim it
// is evidence for, so pointing at that part of the heading can light it.
export type Topic = 0 | 1 | 2 | 3;

const TOPICS: [Exclude<Topic, 0>, RegExp][] = [
  [
    3,
    /^(evaluat|test|check|judg|ground|grad|relevan|filter|retry|failur|fallback|correct|self-correct|source|faithful|bias|flag|heuristic|coverage|interval|bootstrap|regression|human|vote|verdict|gate|held-out|trace|determin|atomic|benchmark|measur|score|limit|cited|reliab)/i,
  ],
  [
    2,
    /^(api|rest|fastapi|postgres|pgvector|database|sql|deliver|schedul|tenant|multi-tenant|container|queue|cloudflare|worker|edge|stream|serv|cpu|cli|library|dashboard|email|whatsapp|telegram|discord|next\.js|python|typescript|session|key|onnx|memory|mb|ms|route|browser|provider|channel|load|pydantic|prometheus|turso|upstash|pandas|csv|excel)/i,
  ],
  [
    1,
    /^(llm|rag|agent|model|prompt|chat|tool|fine-tun|lora|gguf|llama|embed|vector|search|retriev|hybrid|bm25|qwen|langgraph|crewai|litellm|token|question|answer|conversation|mastra|quanti|openai|groq|ollama|assistant|research|plan|output|train|passage|topic|report)/i,
  ],
];

const topicOf = (word: string): Topic => TOPICS.find(([, pattern]) => pattern.test(word.replace(/^\W+/, "")))?.[0] ?? 0;

export const words: { text: string; topic: Topic }[] = projects
  .flatMap((p) => [p.title, p.subtitle, p.summary, p.decision, p.evidence, p.stack.join(" ")])
  .join(" ")
  .split(/\s+/)
  .map((text) => ({ text, topic: topicOf(text) }));
