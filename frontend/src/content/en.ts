// Everything the site says in English, in one object: the facts, and the words
// around them. it.ts says the same in Italian and has the same type, so a
// phrase added here does not compile until it is there too.
import { education, experience } from "./experience.ts";
import { projects } from "./projects.ts";
import { PERSON, SECTIONS } from "./site.ts";
import { familiarSkills, shownSkills } from "./skills.ts";
import type { Locale } from "../routes.ts";

// Which words in the portrait back a part of the claim: none, LLM
// applications, backend systems, reliability.
type Part = [text: string, topic: 0 | 1 | 2 | 3];

const CLAIM: Part[] = [
  ["I build ", 0],
  ["LLM applications", 1],
  [" and the ", 0],
  ["backend systems", 2],
  [" that keep them ", 0],
  ["reliable", 3],
  [".", 0],
];

const words = {
  skip: "Skip to content",
  newTab: "opens in a new tab",
  switchTo: "Italiano",
  theme: "Switch between light and dark",
  nav: "Primary",
  resume: "Resume",
  resumeIn: { en: "in English", it: "in Italian" },
  // What the opening film says (components/home/title.ts): the first line every
  // programmer writes, until its last word is changed for what comes after.
  opening: { before: "Hello,", first: "world.", then: "production.", comment: "// on a friday. what could go wrong?" },
  // What a programmer would leave in the margin: a comment under a title. The
  // slashes come from the style sheet.
  asides: {
    experience: "where i learned that production bites",
    work: "no to-do apps. ok, one reminds you of things",
    about: "the human behind the retries",
    contact: "no bots, please. i know how they are made",
    others: "one more won't hurt",
    missing: "i looked twice",
    end: "EOF. you read all of it. respect",
  },
  // What the caret writes after the hero (components/home/caret.ts). Its first
  // guess is wrong, and its tries are further and further apart.
  act: {
    label: "How I work",
    guess: { before: "An LLM guesses the next", wrong: "banana", right: "word." },
    retry: { before: "When it", fails: "fails,", then: "it tries", again: ["again,", "again,", "again."] },
    test: { before: "Then I try to", breaks: "break it." },
    cases: "I wrote 92 cases to catch RemindrAI's agent out. They caught real regressions.",
  },
  hero: {
    greeting: `hi, I'm ${PERSON.name}, ${PERSON.title}.`,
    claim: CLAIM,
    portrait: `Portrait of ${PERSON.name}`,
    caption: "Set in the words of my projects.",
  },
  // The caret's line before the projects, and the one before the form
  // (components/home/Line.tsx). What is wrong is written first and taken back.
  works: { before: "It works on", wrong: "my machine.", right: "your machine too." },
  turn: { before: "Enough about me.", wrong: "My turn.", right: "Your turn." },
  brief: {
    line: { before: "Too long;", wrong: "didn't read.", right: "here is one page." },
    status: "Availability",
    location: "Based in",
    authorization: "Work authorisation",
    languages: "Languages",
  },
  work: {
    title: "Selected work",
    intro: "Each project has a case study with the problem, the architecture, how I tested it and what it still cannot do.",
    caseStudy: "Case study",
    source: "Source",
    demo: "Live demo",
    of: "of",
  },
  // The scenes beside the projects (components/home/scenes.ts), for a reader
  // who has never written code. A line holds 36 characters.
  scenes: {
    remindrai: {
      ask: "you: remind me about rent on Friday",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      channels: ["Email", "WhatsApp", "Telegram", "Discord"],
      due: "the rent is due today",
    },
    retrieval: {
      ask: "you: how long is the warranty?",
      page: "page",
      pages: ["opening hours", "two years from purchase", "delivery costs", "keep your receipt", "company history"],
      yes: "yes",
      answer: "answer: two years, with receipt",
      checked: "checked against pages 2 and 4",
    },
    judge: {
      ask: "how do I boil an egg?",
      name: "answer",
      one: ["boil the water,", "8 minutes, then", "cold water"],
      two: ["eggs are a very", "good source of", "protein"],
      first: "first look    1 is better",
      again: "swapped       still 1",
    },
    small: { big: "a big AI model", small: "the same model, made small", runs: "runs on an ordinary computer" },
    sheet: {
      ask: "which month sold the most?",
      months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"],
      answer: "answer: August",
    },
    team: {
      ask: "how do chatbots remember things?",
      jobs: ["searches the web", "writes the examples", "writes the report"],
      result: "a report, with sources to check",
    },
  },
  about: {
    education: "Education",
    skills: "Skills",
    skillsIntro:
      "Everything here is used in a project or a job on this site, except the last group. Those I know from coursework or my traineeship, and nothing here shows them.",
    familiar: "Familiar, not shown here",
  },
  contact: {
    intro: "Write to me about a role, a project or a collaboration. I reply to every message.",
    email: "Read by a human. Me.",
    linkedin: "The version of me that wears a suit.",
    github: "The version of me that writes tests.",
  },
  form: {
    labels: { name: "Name", email: "Email", subject: "Subject", message: "Message" },
    required: "All fields are required.",
    privacy: "Privacy",
    count: (typed: number, max: number) => `${typed.toLocaleString("en-US")} / ${max.toLocaleString("en-US")} characters`,
    submit: "Send message",
    sending: "Sending...",
    slow: "Still sending...",
    sent: "Thanks, your message is on its way. I will reply by email.",
    interaction: "Complete the check above the button, then send again.",
    pending: "The check for bots has not finished. Send again in a moment.",
    unavailable: "The check for bots could not load.",
    limited: "Too many messages from this network. Please try again in 15 minutes.",
    failed: "The message could not be sent right now.",
    timeout: "The server took too long to answer.",
    unreachable: "The server could not be reached. Check your connection and try again.",
    orEmail: "You can also email me at",
    // The API answers in English, so here its own words are shown.
    refusedField: null as string | null,
    refusedCheck: null as string | null,
    // Beside the name of the field, on the same line.
    errors: {
      required: () => "Required",
      long: (_: string, max: number) => `${max.toLocaleString("en-US")} characters at most`,
      email: (typed: string): string => (typed.includes("@") ? "Not a valid address" : "The @ is missing"),
      refused: "Check this one",
    },
  },
  privacy: {
    title: "Your message stays private",
    inbox: "It reaches my inbox through Resend, an email delivery service. This site keeps no copy.",
    limit: "To prevent abuse, the site notes when your network sends a message and forgets that after 15 minutes.",
    check: "Cloudflare Turnstile checks that a person is sending the form, using signals such as your IP address and browser. It does not read what you type.",
    cookies: "This site sets no cookies and does no tracking across sites. Cloudflare Web Analytics counts page views without identifying you.",
    language: "If you choose a language or a colour theme, your browser remembers it. The choice is not sent anywhere.",
    delete: "To have a message deleted, email",
    close: "Got it",
  },
  footer: { reviewed: "Content reviewed", source: "Source", ofSite: "of this site", dates: "en-GB" },
  study: {
    back: "All work",
    pipeline: (title: string) => `How ${title} works, in order`,
    role: "My role",
    stack: "Stack",
    links: "Links",
    contents: "On this page",
    glance: "At a glance",
    others: "Other case studies",
    previous: "Previous case study",
    next: "Next case study",
    play: "Play the recording",
  },
  missing: {
    title: "This page does not exist.",
    before: "The address may be mistyped, or the page may have moved. Try the",
    home: "home page",
    after: ", or one of the case studies:",
  },
  broken: { text: "This part of the page could not be displayed.", reload: "Reload page" },
};

export const en = {
  locale: "en" as Locale,
  person: {
    title: PERSON.title as string,
    status: PERSON.status as string,
    location: PERSON.location as string,
    workAuthorization: PERSON.workAuthorization as string,
    languages: PERSON.languages.map(({ name, level }) => ({ name: name as string, level: level as string })),
  },
  sections: SECTIONS.map(({ id, label }) => ({ id: id as string, label: label as string })),
  projects,
  experience,
  education,
  shownSkills,
  familiarSkills,
  words,
};

export type Content = typeof en;
