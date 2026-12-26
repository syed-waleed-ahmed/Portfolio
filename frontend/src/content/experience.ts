// Employment. The facts, the titles and every figure are the CVs'; the words
// are for a reader who scrolls.

export interface Role {
  title: string;
  organization: string;
  period: string;
  location: string;
  // The job in one sentence, for a reader outside the field.
  plain: string;
  bullets: string[];
}

export const experience: Role[] = [
  {
    title: "AI Software Engineer, Master's thesis internship",
    organization: "MemorAIz S.r.l.",
    period: "Feb 2026 - Sep 2026",
    location: "Bologna, Italy",
    plain: "I designed and built RemindrAI, a service that chatbots plug in so people can ask them for reminders.",
    bullets: [
      "An agent reads the chat, creates the reminder through tool calls, and the service delivers it by Email, WhatsApp, Telegram or Discord. H-FARM's Student Assistant was its first pilot.",
      "Delivery is safe to retry: atomic database claims, stale-claim recovery, deduplication per channel, backoff kept in the database, a dead-letter queue and signature-verified webhooks. 25 failure-injection tests run it against real SQL.",
      "The model never controls who the user or tenant is, so an injected prompt cannot act on someone else's reminders. My 92-case evaluation set caught real prompt regressions.",
      "Each organization is isolated, with its own hashed API keys, quotas, audited data export and erasure, and there is a Next.js console for operators.",
      "I also built the MemorAIz Onboarding Assistant, a deployed agent that interviews new clients and fills in a live company profile, with retrieval over pgvector.",
    ],
  },
  {
    title: "Machine Learning Intern, part-time (about 240 hours)",
    organization: "Fruugle SIA",
    period: "Jan 2026 - Apr 2026",
    location: "Latvia (remote)",
    plain: "I built a model that recognises the same grocery product across seven supermarket chains in Italy.",
    bullets: [
      "The model is an XGBoost pair classifier built over 81K product records. It reached 97.5% accuracy and 0.995 ROC-AUC on a balanced held-out set of product pairs.",
      "In 5-fold cross-validation it scored 97.6%, against 95.8% for a logistic-regression baseline, and I ran feature ablations to back that up.",
      "The batch job I built shortlists candidates with TF-IDF and applies brand and similarity guardrails. It scored 24K unlabelled products and proposed matches for 9.2K of them for review.",
    ],
  },
  {
    title: "Technology Trainee, software and data",
    organization: "Jubilee Life Insurance Co. Ltd.",
    period: "Jan 2024 - Oct 2024",
    location: "Karachi, Pakistan",
    plain: "I rotated through development, databases and security operations at an insurance company.",
    bullets: [
      "I built internal tools with React, ASP.NET Core, PHP and MySQL, and ETL pipelines over 100K+ records.",
      "I cut database response times by about 40% by tuning SQL queries and stored procedures, and delivered 15+ SSRS and Power BI reports.",
    ],
  },
];

export interface Study {
  degree: string;
  institution: string;
  period: string;
  note?: string;
}

export const education: Study[] = [
  {
    degree: "MSc Automation Engineering",
    institution: "University of Bologna (Alma Mater Studiorum), Italy",
    period: "Oct 2024 - Oct 2026",
    note: "Thesis: RemindrAI, built at MemorAIz S.r.l.",
  },
  {
    degree: "Erasmus+ exchange",
    institution: "University of Twente, Netherlands",
    period: "Sep 2025 - Jan 2026",
    note: "Machine Learning I and II, Deep Learning",
  },
  {
    degree: "BE Electrical Engineering",
    institution: "NED University of Engineering and Technology, Karachi, Pakistan",
    period: "Oct 2019 - Aug 2023",
  },
  // Course completions, not AWS certification exams; the CVs list them the same way. They
  // are the AI Practitioner learning plan's 8 courses, Building Generative AI Applications
  // Using Amazon Bedrock, the ML Engineer Associate curriculum overview and Cloud
  // Practitioner Essentials. The entry is one line because the home page has no bytes to spare.
  {
    degree: "AWS AI, Bedrock and cloud courses",
    institution: "Online courses",
    period: "2026",
  },
];
