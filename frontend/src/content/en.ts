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

// A word, and how likely it is, in percent.
type Round = [first: [string, number], ...others: [string, number][]];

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
  up: "Back to the top",
  // What the dock leads to on a case study: a name, and what it goes on with
  // where there is room.
  ways: {
    home: "Home",
    before: "Previous",
    demo: "Demo",
    how: "How it works",
    results: "Results",
    next: "Next",
  },
  resume: "Resume",
  resumeIn: { en: "in English", it: "in Italian" },
  // What the opening film says (components/home/Opening.tsx), and what the
  // machine has to say about it.
  opening: { says: "Coffee is never enough.", warns: "warning: cup overflow. pouring anyway." },
  // How the home page ends, and how a case study does, whose last part is what
  // the project cannot do (components/home/Ending.tsx).
  endings: {
    home: { before: "EOF. you read all of it.", wrong: "why?", right: "respect." },
    "case-study": { before: "EOF. even the limits.", wrong: "why?", right: "respect." },
  },
  // What a programmer would leave in the margin: a comment under a title. The
  // slashes come from the style sheet.
  asides: {
    experience: "where i learned that production bites",
    work: "no to-do apps. ok, one reminds you of things",
    about: "runs on coffee. no fallback configured",
    contact: "no bots, please. i know how they are made",
    missing: "i looked twice. must be the cache",
    // One under each job and each project, in their order.
    jobs: ["at least once is easy. once is the job", "two things are hard: naming things, and yoghurt", "SELECT * FROM lessons_learned"],
    projects: [
      "cron, with manners",
      "trust, but verify. mostly verify",
      "quis custodiet ipsos custodes? the same one, asked twice",
      "small model, no gpu, no excuses",
      "never let a poet do the accounts",
      "a meeting that could have been a for loop",
    ],
    console: "you opened the console. one of us, then. the source is on github",
    familiar: "i have read the docs. some of them twice",
    footer: "no animation library was used. nobody stopped me",
  },
  // The cup beside About (components/home/Cup.tsx), from full to empty.
  cup: { name: "fuel", says: ["anything is possible", "who wrote this code?", "ah. i did", "do not deploy", "brb"] },
  // How a language model writes (components/home/Guess.tsx): a sentence, and for
  // each word it still needs what it could be, the likeliest first.
  guess: {
    line: { before: "All an AI does is guess", wrong: "right.", right: "the next word." },
    start: "Sorry I'm late, the",
    rounds: [
      [
        ["train", 61],
        ["traffic", 27],
        ["dog", 11],
        ["alien", 1],
      ],
      [
        ["was", 74],
        ["is", 19],
        ["left", 6],
        ["exploded", 1],
      ],
      [
        ["late", 70],
        ["cancelled", 24],
        ["on strike", 5],
        ["delicious", 1],
      ],
    ] as Round[],
    steps: [
      "It has read a lot, so it knows what tends to come next.",
      "It takes a likely word. Then it starts again.",
      "It never checks whether that is true. That's my job.",
    ],
    odds: "percentages made up. like most percentages",
  },
  hero: {
    greeting: `hi, I'm ${PERSON.name}, ${PERSON.title}.`,
    claim: CLAIM,
    portrait: `Portrait of ${PERSON.name}`,
    caption: "Set in the words of my projects.",
  },
  // The scenes (components/home/Stage.tsx). In each the caret first writes what
  // is wrong and takes it back. These three stand under the job they are about.
  interview: {
    line: { before: "You talk.", wrong: "You fill in the form.", right: "It fills in the form." },
    asks: ["So, what do you do?", "And where?"],
    // Every second part is what the form wants to know.
    answers: [
      ["We ", "bake bread", ", since ", "1962", "."],
      ["", "Three shops", ", all of them in ", "Bologna", "."],
    ],
    profile: "Company profile",
    fields: [
      ["Business", "Bakery"],
      ["Since", "1962"],
      ["Shops", "3"],
      ["City", "Bologna"],
    ],
    made: "the bakery is made up. the agent is in production",
  },
  drawers: {
    line: { before: "The database isn't slow.", wrong: "It's thinking.", right: "The question is." },
    asked: ["Asked badly, it opens every drawer.", "Asked well, it knows which to leave shut."],
    waits: ["all of the wait", "about 40% less"],
    made: "the drawers are a drawing. the 40% is not",
  },
  same: {
    line: { before: "Seven shops,", wrong: "seven yoghurts.", right: "one yoghurt." },
    found: "the same one, in 7 shops",
    name: "Greek yoghurt",
    made: "i made these labels up. shops need no help",
  },
  week: {
    line: { before: "You will forget.", wrong: "So will it.", right: "It won't." },
    ask: "Remind me to call mum on Sunday",
    // The day and the hour, a character for each place on the board.
    board: ["FRI1620", "SAT0941", "SUN1800"],
    days: ["Friday: you ask.", "Saturday: you forget.", "Sunday: it doesn't."],
    notice: "Call mum.",
    once: "once. nobody likes a robot that nags",
  },
  layers: {
    line: { before: "You see a chat.", wrong: "That is all.", right: "I build the rest." },
    reply: "Sure.",
    tries: ["18:00 no signal", "18:01 still no signal", "18:03 sent"],
    meant: [
      ["call mum", "what"],
      ["on Sunday", "when"],
    ],
    names: [
      "what you see",
      "what works out what you meant",
      "what remembers it until Sunday",
      "what tries again when the wifi dies",
      "what holds all of it up",
    ],
  },
  // What the films show (components/home/Shown.tsx): each project on its case
  // study, and three habits of the trade between the sections of the home page.
  films: {
    remindrai: {
      line: { before: "Ask once.", wrong: "Hope for the best.", right: "It gets there." },
      steps: [
        "You ask once, in a chat.",
        "The day comes. The wifi does not.",
        "It tries again. It is not offended.",
        "It gets through. Once, not three times.",
      ],
    },
    "self-correcting-rag": {
      line: { before: "It does not know,", wrong: "so it makes it up.", right: "so it looks it up." },
      steps: [
        "You ask something about your documents.",
        "It searches them all, so that you don't have to.",
        "It keeps the few that speak of it.",
        "It answers from those, then checks its own homework.",
      ],
    },
    "llm-as-judge": {
      line: { before: "Every judge has a favourite,", wrong: "except mine.", right: "so I swap the seats." },
      steps: [
        "Two answers. The AI judge prefers one.",
        "The two change places, and it judges again.",
        "The same one wins? Then it counts.",
        "Another one wins? Then the judge just likes whoever goes first.",
      ],
    },
    "fastapi-niche-assistant": {
      line: { before: "Same elephant,", wrong: "bigger zoo.", right: "smaller box." },
      steps: [
        "This is a small language model. Small, for an elephant.",
        "I taught it one subject.",
        "Then I rounded its numbers until it fitted in 1 GB.",
        "Now it runs without a graphics card.",
      ],
    },
    "ai-workflow-assistant": {
      line: { before: "A mess goes in,", wrong: "a mess comes out.", right: "an answer comes out." },
      steps: [
        "You bring a spreadsheet and a question.",
        "The AI decides which sums are needed.",
        "Tested code does the sums. The AI is not allowed to.",
        "Every number in the findings is checked before you read it.",
      ],
    },
    "multi-agent-research-team": {
      line: { before: "Three AIs, one job,", wrong: "nine meetings.", right: "no meetings." },
      steps: [
        "The first one searches the web.",
        "The second one writes the examples.",
        "The third one puts the report together.",
        "Every link in it is checked against what the search found.",
      ],
    },
    dominoes: {
      line: { before: "One small change.", wrong: "It's only one line.", right: "Guess what went wrong." },
      steps: [
        "I change one small thing.",
        "The login falls over. Then the shop. Then everybody's Friday evening.",
        "The coloured one is a test. It stops there.",
      ],
    },
    duck: {
      line: { before: "When I am stuck, I ask", wrong: "an AI.", right: "a duck." },
      steps: ["I explain the problem to it, out loud.", "Halfway through, I hear my own mistake.", "It never takes the credit. Senior material."],
    },
    pisa: {
      line: { before: "That is not a bug.", wrong: "It never happened.", right: "It's a feature." },
      steps: ["It began to lean while they were still building it.", "On and off, the fix took 800 years.", "Now people queue to see the bug."],
    },
  },
  // The second scene of each case study (components/case-study/).
  homework: {
    line: { before: "Trust me.", wrong: "I'm an AI.", right: "Show me where." },
    question: "How long is the warranty?",
    // What it says, and the page that says so.
    answers: [
      ["Two years.", "page 4"],
      ["It covers water.", "page 9"],
      ["It covers volcanoes.", ""],
      ["It does not mention volcanoes.", "better"],
    ],
    who: "says who?",
    passed: "in my tests the first try always passed. i check anyway",
  },
  longer: {
    line: { before: "The longer answer wins.", wrong: "It knows more.", right: "It's just longer." },
    question: "Is water wet?",
    short: "Yes.",
    long: [
      "What a great question.",
      "Water has fascinated people for thousands of years.",
      "There are many ways to look at it, and each has its merits.",
      "It is important to note that it depends.",
      "In conclusion: yes.",
    ],
    flag: "longer. better?",
    steps: ["Two answers that say the same.", "An AI judge may give more marks to the one that goes on.", "My library puts up a flag: look at this one twice."],
  },
  rounded: {
    line: { before: "Pi is 3.14.", wrong: "Ask a mathematician.", right: "Close enough." },
    point: ".",
    steps: [
      "A language model is a very long list of numbers.",
      "I kept the start of each and dropped the rest.",
      "A quarter of the places, and my tests could not measure the difference.",
    ],
    caveat: "4 bits for 16, on questions i put together myself. no human has marked the answers",
  },
  checked: {
    line: { before: "It sounds right.", wrong: "So it is right.", right: "I check the sums." },
    report: "What the AI wrote",
    // Before the figure, the figure, after it, and what it should have been.
    said: [
      ["Sales grew by", "12%", " in May.", ""],
      ["Rome sold the most:", "4,120", ".", ""],
      ["Returns fell by", "90%", ".", "9%"],
    ],
    receipt: "What was counted",
    sums: [
      ["May", "+12%"],
      ["Rome", "4,120"],
      ["Returns", "-9%"],
    ],
    caveat: "the shop is made up. the check reads the numbers, not the words around them",
  },
  traced: {
    line: { before: "It names its source.", wrong: "Looks real to me.", right: "I look it up." },
    report: "The report links to",
    links: ["wiki.example/locks", "docs.example/queues", "blog.example/retries", "docs.example/exactly-what-you-need"],
    found: "The search found",
    pages: ["docs.example/queues", "blog.example/retries", "wiki.example/locks", "news.example/outage"],
    flag: "never found",
    steps: [
      "The search writes down every address it finds.",
      "Every link in the report has to be one of them.",
      "One that is not was made up, however good it looks. It gets a flag.",
    ],
    caveat: "addresses made up. this check does not read what the page says",
  },
  captcha: {
    line: { before: "Prove you are human.", wrong: "Beep.", right: "Good luck." },
    ask: "Select all squares with",
    what: "traffic lights",
    steps: ["These four, no doubt.", "But the pole. Does the pole count?", "Nobody knows. The robots pass anyway."],
    fail: "i work with ai, and i fail these",
  },
  // The caret's line before the form (components/home/Line.tsx).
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
    intro: "Each project has a case study with the problem, the architecture, how I tested it, and what it still cannot do, because you would find out anyway.",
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
    intro: 'Write to me about a role, a project or a collaboration. I reply to every message, even to the ones that open with "quick question".',
    email: "Read by a human. Me.",
    linkedin: "The version of me that wears a suit.",
    github: "The version of me that writes tests.",
  },
  form: {
    labels: { name: "Name", email: "Email", subject: "Subject", message: "Message" },
    required: "All fields are required. Yes, the subject too.",
    privacy: "Privacy",
    count: (typed: number, max: number) => `${typed.toLocaleString("en-US")} / ${max.toLocaleString("en-US")} characters`,
    submit: "Send message",
    sending: "Sending...",
    slow: "Still sending. The server is taking its time.",
    sent: "Thanks, your message is on its way. I will reply by email.",
    interaction: "Complete the check above the button, then send again.",
    pending: "The check for bots has not finished. Send again in a moment.",
    unavailable: "The check for bots could not load.",
    limited: "Too many messages from this network. Have a coffee, and try again in 15 minutes.",
    failed: "The message could not be sent right now. It's not you, it's the server.",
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
  footer: { source: "the source of this site", email: "by email" },
  study: {
    pipeline: (title: string) => `How ${title} works, in order`,
    role: "My role",
    stack: "Stack",
    links: "Links",
    glance: "In short",
    parts: { problem: "The problem", does: "What it does", result: "What came of it", catch: "The catch" },
    use: "How to use it",
    how: "How it works",
    results: "Does it work?",
    limits: "What it cannot do",
    asides: {
      glance: "tl;dr, for people with a life",
      use: "the manual nobody reads, as a film",
      how: "no magic. i checked",
      results: "in theory, yes. here is the practice",
      limits: "known issues, or: my weekend plans",
    },
    fold: "Under the hood",
    foldAside: "for whoever builds these things. bring coffee",
    film: (title: string) => `How to use ${title}, a short film without sound`,
    play: "Play the film",
    rest: {
      public: "That was the short version. The long one, with every decision and every test, is on GitHub:",
      private: "That was the short version. The code belongs to MemorAIz and stays private, but I like talking about it:",
      ask: "ask me",
    },
  },
  missing: {
    wall: { before: "404:", word: "not found." },
    title: "This page does not exist.",
    says: "The address may be mistyped, or the page may have moved. The bar below knows the way, which makes one of us.",
  },
  broken: { text: "This part of the page could not be displayed. It worked on my machine.", reload: "Reload page" },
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
