// What each demo film shows: the moments of the recording (seconds), how fast,
// and the part of the page to look at ([x, y, width] in its CSS pixels).
import { reminders } from "./reminders.js";

export const FPS = 30;

const faster = { en: (n) => `${n}x faster`, it: (n) => `${n.toLocaleString("it")} volte più veloce` };
const how = { en: "how to use it", it: "come si usa" };

export const films = {
  remindrai: {
    open: { length: 3.2, size: 190 },
    scene: reminders,
    take: null,
    shots: [
      { from: 0, to: 4.6, step: 0, view: [0, 0, 1280], chip: "drawn" },
      { from: 0, to: 4.4, step: 1, view: [0, 0, 1280] },
      { from: 0, to: 5.2, step: 2, view: [0, 0, 1280] },
      { from: 0, to: 5.2, step: 3, view: [0, 0, 1280] },
    ],
    stack: ["TypeScript", "Next.js", "Mastra", "Turso / libSQL", "Upstash QStash"],
    en: {
      title: ["RemindrAI"],
      drawn: "a drawing: the real one is private",
      steps: ["Ask for it in your own words", "It works out what, and when", "At that time it writes to you", "If one app fails, only that one retries"],
      specs: [
        ["4", "ways to reach you: email, WhatsApp, Telegram and Discord"],
        ["92", "test cases, written by me: 96.2 to 97.8% of the runs passed"],
        ["1", "pilot, 22 messages in a year: too few to call it proven"],
      ],
    },
    it: {
      title: ["RemindrAI"],
      drawn: "un disegno: quello vero è privato",
      steps: ["Chiedilo con parole tue", "Capisce che cosa, e quando", "A quell'ora ti scrive", "Se un'app non risponde, riprova solo quella"],
      specs: [
        ["4", "modi per raggiungerti: email, WhatsApp, Telegram e Discord"],
        ["92", "casi di prova, scritti da me: superati dal 96,2 al 97,8% delle esecuzioni"],
        ["1", "progetto pilota, 22 messaggi in un anno: pochi per dirlo collaudato"],
      ],
    },
  },
  "self-correcting-rag": {
    open: { length: 3.2, width: 800 },
    take: "scrag",
    shots: [
      { from: 0.2, to: 1.5, step: 0, view: [130, 40, 960] },
      { from: 1.5, to: 6.5, step: 0, view: [130, 180, 1010], speed: 1.25 },
      { from: 11.2, to: 14.6, step: 1, view: [136, 340, 640], cut: true, ring: [146, 392, 610, 78] },
      { from: 14.6, to: 14.9, step: 2, view: [136, 356, 640], hold: 3.2, ring: [146, 470, 610, 78] },
      { from: 17.2, to: 20.6, step: 3, view: [160, 62, 880], cut: true, hold: 1.2 },
    ],
    stack: ["Python", "FastAPI", "pgvector", "Next.js", "Prometheus"],
    en: {
      title: ["Self-", "Correcting", "RAG"],
      steps: [
        "Ask the documents a question",
        "It finds the passages that matter",
        "It writes, then marks its own homework",
        "You get the answer with its mark",
      ],
      specs: [
        ["2", "searches for every question: by keyword and by meaning"],
        ["210 MB", "of memory at the peak, so it lives on a free server"],
        ["0 of 8", "results changed by its second try, in my own small test"],
      ],
    },
    it: {
      title: ["Self-", "Correcting", "RAG"],
      steps: ["Fai una domanda ai documenti", "Trova i passaggi che servono", "Scrive, poi si corregge il compito da solo", "Hai la risposta con il suo voto"],
      specs: [
        ["2", "ricerche per ogni domanda: per parola chiave e per significato"],
        ["210 MB", "di memoria al massimo, così vive su un server gratuito"],
        ["0 su 8", "risultati cambiati dal secondo tentativo, in una mia piccola prova"],
      ],
    },
  },
  "llm-as-judge": {
    open: {
      length: 3.0,
      parts: [
        [0, 1.25],
        [2.3, 2.99],
      ],
      width: 820,
    },
    take: "judge",
    shots: [
      { from: 0.3, to: 2.4, step: 0, view: [360, 100, 860] },
      { from: 3.2, to: 6.4, step: 0, view: [360, 318, 860], cut: true },
      { from: 9.9, to: 13.2, step: 1, view: [16, 366, 520], ring: [24, 440, 270, 56], hold: 0.5 },
      { from: 16.4, to: 21.6, step: 2, view: [360, 320, 860], speed: 1.6 },
      { from: 30.2, to: 31.3, step: 3, view: [360, 172, 860], cut: true, hold: 3, ring: [370, 188, 838, 202] },
      { from: 34.4, to: 37.4, step: 4, view: [360, 330, 860], cut: true, hold: 1 },
    ],
    stack: ["Python", "Pydantic", "FastAPI", "Streamlit", "Groq / Ollama"],
    en: {
      title: ["LLM-as-", "Judge"],
      steps: [
        "Give it a question and two answers",
        "Let it judge twice, order swapped",
        "Press Compare",
        "A wins both times, so it counts",
        "And it tells you why",
      ],
      specs: [
        ["2x", "every pair can be judged twice, the second time swapped"],
        ["72%", "agreement with human votes, on only 30 public pairs"],
        ["PyPI", "one package: a library, a command line, an API, a dashboard"],
      ],
    },
    it: {
      title: ["LLM-as-", "Judge"],
      steps: [
        "Dagli una domanda e due risposte",
        "Fallo giudicare due volte, a ordine invertito",
        "Premi Compare",
        "A vince entrambe le volte, quindi vale",
        "E ti dice perché",
      ],
      specs: [
        ["2x", "ogni coppia può essere giudicata due volte, la seconda invertita"],
        ["72%", "di accordo con i voti umani, su sole 30 coppie pubbliche"],
        ["PyPI", "un solo pacchetto: libreria, riga di comando, API e dashboard"],
      ],
    },
  },
  "fastapi-niche-assistant": {
    open: { length: 3.2, width: 760 },
    take: "fastapi",
    shots: [
      { from: 0.2, to: 1.7, step: 0, view: [20, 70, 860] },
      { from: 1.7, to: 5.8, step: 0, view: [40, 362, 810], speed: 1.15 },
      { from: 6.4, to: 15.9, step: 1, view: [20, 90, 830], speed: 1.7 },
      { from: 16.2, to: 17.2, step: 2, view: [20, 100, 830], hold: 2.4, ring: [58, 178, 776, 256] },
      { from: 17.4, to: 19.6, step: 3, view: [40, 366, 780], hold: 1.2, ring: [54, 512, 700, 44] },
    ],
    stack: ["Python", "LoRA / PEFT", "llama.cpp", "FastAPI", "Cloudflare Workers"],
    en: {
      title: ["FastAPI", "Niche", "Assistant"],
      steps: [
        "Ask how to do something in FastAPI",
        "A small model answers, no graphics card",
        "You get code you can copy",
        "It took 8.7 seconds, and it says so",
      ],
      specs: [
        ["1 GB", "the whole model, light enough for an ordinary processor"],
        ["+0.096", "over the untrained model on 108 questions, scored by a program, not by people"],
        ["0.02", "is all a new version may lose, or it is not released"],
      ],
    },
    it: {
      title: ["FastAPI", "Niche", "Assistant"],
      steps: [
        "Chiedi come fare qualcosa in FastAPI",
        "Un modello piccolo risponde, senza GPU",
        "Hai codice pronto da copiare",
        "Ci ha messo 8,7 secondi, e lo dice",
      ],
      specs: [
        ["1 GB", "tutto il modello, abbastanza leggero per un normale processore"],
        ["+0,096", "sul modello non addestrato in 108 domande, con voti dati da un programma, non da persone"],
        ["0,02", "è tutto ciò che una nuova versione può perdere, o non esce"],
      ],
    },
  },
  "ai-workflow-assistant": {
    open: { length: 3.2, width: 860 },
    take: "aiwf",
    shots: [
      { from: 0.2, to: 2.7, step: 0, view: [330, 270, 880] },
      { from: 4.0, to: 9.4, step: 1, view: [340, 262, 880], speed: 1.35, cut: true },
      { from: 10.8, to: 16.4, step: 2, view: [262, 140, 1000], speed: 1.4, cut: true },
      { from: 17.2, to: 18.9, step: 3, view: [262, 262, 700], hold: 2.1, cut: true, ring: [266, 412, 372, 40] },
      { from: 26.8, to: 28.6, step: 4, view: [262, 84, 800], hold: 2, cut: true },
    ],
    stack: ["Python", "LangGraph", "pandas", "FastAPI", "Next.js", "PostgreSQL"],
    en: {
      title: ["AI Workflow", "Assistant"],
      steps: [
        "Give it a spreadsheet, or try the sample",
        "Ask in your own words",
        "The AI plans, tested code does the sums",
        "Every figure is checked against the data",
        "Your answer, with a tick on each number",
      ],
      specs: [
        ["0", "lines of code written by the model are ever run"],
        ["404", "is all you get if you ask for someone else's data, on 14 tested routes"],
        ["?", "how often the reports are right: I have not measured it"],
      ],
    },
    it: {
      title: ["AI Workflow", "Assistant"],
      steps: [
        "Dagli un foglio, o prova l'esempio",
        "Chiedi con parole tue",
        "L'AI pianifica, il codice testato fa i conti",
        "Ogni cifra è confrontata con i dati",
        "La risposta, con la spunta su ogni numero",
      ],
      specs: [
        ["0", "righe di codice scritte dal modello ed eseguite"],
        ["404", "è tutto ciò che ottieni se chiedi i dati di un altro, su 14 percorsi provati"],
        ["?", "quanto spesso i report sono giusti: non l'ho misurato"],
      ],
    },
  },
  "multi-agent-research-team": {
    open: { length: 4.0, width: 640, shift: 0.1 },
    take: "team",
    shots: [
      { from: 0.2, to: 1.5, step: 0, view: [10, 130, 960] },
      { from: 1.5, to: 5.8, step: 0, view: [10, 290, 900], speed: 1.15 },
      { from: 7.6, to: 47.2, step: 1, view: [10, 292, 950], speed: 7, cut: true },
      { from: 54.4, to: 55.6, step: 2, view: [20, 160, 900], hold: 3, cut: true, ring: [56, 372, 656, 134] },
      { from: 57.6, to: 60.2, step: 3, view: [20, 76, 900], hold: 1.2, cut: true },
    ],
    stack: ["Python", "CrewAI", "LiteLLM", "FastAPI", "React"],
    en: {
      title: ["Multi-Agent", "Research", "Team"],
      steps: ["Give the team a topic", "Three agents work, one after another", "It checks where every link came from", "You get a report with its sources"],
      specs: [
        ["3", "agents in a fixed order, so the cost stays under control"],
        ["7 of 7", "links came from the search. It checks links, not facts"],
        ["12", "topics tested: three agents were no better than one. Yes, I checked"],
      ],
    },
    it: {
      title: ["Multi-Agent", "Research", "Team"],
      steps: ["Dai un argomento alla squadra", "Tre agenti lavorano, uno dopo l'altro", "Controlla da dove arriva ogni link", "Hai un report con le sue fonti"],
      specs: [
        ["3", "agenti in ordine fisso, così il costo resta sotto controllo"],
        ["7 su 7", "link arrivano dalla ricerca. Controlla i link, non i fatti"],
        ["12", "argomenti provati: tre agenti non hanno fatto meglio di uno. Sì, ho controllato"],
      ],
    },
  },
};

export const wordsFor = (slug, locale) => ({ ...films[slug][locale], how: how[locale], stack: films[slug].stack, faster: faster[locale], locale });
