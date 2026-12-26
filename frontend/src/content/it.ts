// The site in Italian. Only the words are here: slugs, links, dates in ISO
// form, stacks and pictures come from the English files, so a fact that is not
// a sentence is still written once. test/italian.test.ts holds the figures of
// the two languages together.
import { en, type Content } from "./en.ts";
import type { Role, Study } from "./experience.ts";
import type { Project } from "./projects.ts";
import { PERSON } from "./site.ts";

type ProjectText = Pick<Project, "subtitle" | "plain" | "context" | "period" | "summary" | "pipeline" | "decision" | "evidence">;

const INDEPENDENT = "Progetto indipendente";

const projectText: Record<string, ProjectText> = {
  remindrai: {
    subtitle: "promemoria e messaggi multi-tenant da integrare in altre applicazioni",
    plain: "Chiedi a un chatbot di ricordarti una cosa, e il promemoria ti arriva il giorno giusto, per email, WhatsApp, Telegram o Discord.",
    context: "Tesi magistrale, MemorAIz S.r.l.",
    period: "feb - set 2026",
    summary:
      "Le app di chat integrano RemindrAI invece di costruirsi uno scheduler. Un agente trasforma un messaggio in un promemoria, e un ciclo di consegna lo invia per Email, WhatsApp, Telegram o Discord. Riprova gli invii falliti e salta i canali già registrati come inviati.",
    pipeline: [
      "Messaggio in chat",
      "Tool call dell'agente",
      "API del tenant",
      "Riga del promemoria",
      "Presa atomica alla scadenza",
      "Adattatore del canale",
      "Email, WhatsApp, Telegram, Discord",
    ],
    decision:
      "Il modello non decide mai chi è l'utente. Il tenant viene dalla chiave API e l'utente dalla sessione dell'app host, quindi una prompt injection non può raggiungere i promemoria di qualcun altro.",
    evidence:
      "Ho scritto 92 casi per valutare l'agente, e hanno trovato regressioni reali. Una modifica al prompt, per esempio, ha portato un modello da 17 a 12 esecuzioni riuscite su 18 tra conversazione e correzione. In un benchmark locale, prendere 100 promemoria scaduti ha richiesto in mediana 7,5 ms con 1K in attesa e 11,1 ms con 100K.",
  },
  "self-correcting-rag": {
    subtitle: "ricerca ibrida con filtro di pertinenza e verifica sulle fonti",
    plain: "Fai una domanda sui tuoi documenti. Risponde con quello che c'è scritto, e controlla la risposta sui documenti prima di mostrarla.",
    context: INDEPENDENT,
    period: "nov 2025 - lug 2026; ricostruito nov 2026",
    summary:
      "Un servizio di domande e risposte che combina BM25 e ricerca vettoriale, scarta i passaggi fuori tema con un filtro LLM e valuta ogni risposta sulle sue fonti prima di restituirla, con una sola correzione quando il voto è basso.",
    pipeline: ["Domanda", "BM25 + ricerca vettoriale", "Fusione dei ranking", "Filtro di pertinenza", "Risposta", "Verifica sulle fonti", "Una correzione"],
    decision:
      "Gli embedding girano su ONNX invece che su torch: metà della memoria di picco (211 contro 428 MB) e un quarto del tempo per query (3,0 contro 12,3 ms), con vettori identici. Il servizio arriva a 210 MB in un container gratuito da 512 MB.",
    evidence:
      "I test di carico in locale sono arrivati a 300 utenti simulati senza errori, con uno stub al posto del modello. Sulle 60 domande scritte da me la ricerca ibrida non è mai stata peggiore di quella densa nel recall, ma ha guadagnato solo due domande, con un intervallo che include lo zero. Su otto domande con risposta l'autocorrezione non ha cambiato nessun esito e ha usato 2,6 volte i token.",
  },
  "llm-as-judge": {
    subtitle: "una libreria per valutare le risposte degli LLM",
    plain: "Le dai due risposte di un'AI e ti dice quale è migliore. Lo chiede due volte, a ordine invertito, per scoprire un giudizio di parte.",
    context: INDEPENDENT,
    period: "nov 2025 - lug 2026; ricostruito nov 2026",
    summary:
      "Una libreria Python con CLI, API REST e dashboard che usa un LLM per valutare le risposte di altri LLM. Confronta due risposte, dà un voto a una o ne ordina diverse. Può anche valutare una risposta rispetto a un riferimento, una risposta RAG rispetto alle sue fonti, o i passi di un agente.",
    pipeline: ["Risposte da confrontare", "Prompt del giudice, due ordini", "Punteggi estratti", "Euristiche sui bias", "Report, API o dashboard"],
    decision:
      "Una coppia può essere giudicata nei due ordini, in parallelo, e un vincitore che cambia con l'ordine viene segnalato, perché i giudici LLM preferiscono la risposta che leggono per prima. I numeri di un verdetto prevalgono sempre sul testo del giudice.",
    evidence:
      "È su PyPI, e i suoi test coprono il 98% delle righe della libreria. Il giudice predefinito ha concordato con il 72% dei voti umani, ma su sole 30 coppie pubbliche (intervallo al 95% da 54% a 85%). A parte il controllo dell'ordine, le segnalazioni di bias sono euristiche.",
  },
  "fastapi-niche-assistant": {
    subtitle: "un piccolo modello con fine-tuning servito su CPU",
    plain:
      "Un piccolo modello di AI che ho addestrato a rispondere su un solo strumento per programmatori, FastAPI, e reso così leggero da girare senza scheda grafica.",
    context: INDEPENDENT,
    period: "nov 2025 - lug 2026; ricostruito nov 2026",
    summary:
      "Qwen2.5-Coder-1.5B con fine-tuning LoRA per rispondere a domande su FastAPI, quantizzato in un GGUF da 1 GB e servito da llama.cpp su CPU dietro un'API in streaming compatibile con OpenAI, con un Cloudflare Worker davanti.",
    pipeline: ["Coppie domanda-risposta", "Fine-tuning LoRA", "Merge", "Quantizzazione GGUF", "llama.cpp su Cloud Run", "Worker sull'edge"],
    decision:
      "Due gate di valutazione decidono un rilascio: un fine-tuning deve battere il proprio modello base, e un nuovo rilascio può scendere al massimo di 0,02 sotto quello in produzione, rivalutato sulla stessa macchina.",
    evidence:
      "Su 108 esempi held-out il fine-tuning ha superato il modello base di 0,096 (IC 95% da 0,051 a 0,141, bootstrap appaiato; 0,114 con lo scorer usato in addestramento). Il punteggio unisce parole chiave richiamate, codice che supera il parsing e ROUGE-L. Un modello ha aiutato a scrivere sia i dati di addestramento sia quelli di valutazione, e nessuna persona ha valutato le risposte.",
  },
  "ai-workflow-assistant": {
    subtitle: "un analista di dati per fogli di calcolo",
    plain: "Carichi un foglio di calcolo e fai una domanda con parole tue. Ricevi grafici e conclusioni, con i numeri controllati sui tuoi dati.",
    context: INDEPENDENT,
    period: "nov 2025; ricostruito nov 2026",
    summary:
      "Carichi un file CSV o Excel, fai una domanda in linguaggio naturale e ricevi un report con metriche, grafici e conclusioni. Un agente LangGraph pianifica l'analisi e chiama tool pandas deterministici. Niente di ciò che scrive il modello viene eseguito come codice.",
    pipeline: ["Foglio di calcolo", "Profilo", "Piano dell'agente", "Tool pandas", "Bozza del report", "Controllo dei numeri", "Report"],
    decision:
      "Il modello non scrive mai codice che viene eseguito. Sceglie da un insieme fisso di tool pandas testati, e ogni numero nelle conclusioni del report viene confrontato con i valori calcolati da quei tool.",
    evidence:
      "Chi chiede i dati di un altro utente riceve un 404 su tutte le 14 route testate, e le colonne calcolate accettano solo aritmetica, provata contro circa 30 payload di injection. Ogni numero nelle conclusioni di un report è ricondotto a un valore calcolato oppure segnalato. Non ho misurato quanto spesso i report siano corretti.",
  },
  "multi-agent-research-team": {
    subtitle: "una pipeline di ricerca in tre fasi con avanzamento dal vivo",
    plain: "Tre agenti di AI si dividono un lavoro: uno cerca sul web, uno scrive esempi di codice, uno mette insieme il report con le sue fonti.",
    context: INDEPENDENT,
    period: "nov 2025 - lug 2026; ricostruito nov 2026",
    summary:
      "Tre agenti CrewAI fanno ricerche sul web su un argomento, scrivono esempi di codice e compongono un report Markdown con le citazioni, mentre il browser mostra ogni ricerca, ogni nuovo tentativo e ogni passaggio a un altro provider mentre accade.",
    pipeline: ["Tema", "Agente di ricerca", "Agente di codice", "Agente coordinatore", "Controllo dei link", "Report con citazioni"],
    decision:
      "Le tre fasi hanno un ordine fisso e nessun agente delega a un altro. La ricerca web è l'unico tool, quindi costi e comportamento restano limitati, e una fase può ripartire su un modello di riserva quando un provider applica un rate limit.",
    evidence:
      "Quando un provider applica un rate limit, la fase aspetta e poi riparte su un modello di riserva. Ogni link del report viene confrontato con gli URL restituiti dalla ricerca, e quelli senza riscontro vengono segnalati. Su dodici temi i report non sono stati migliori di quelli di un singolo agente, e gli esempi di codice passano dal parser ma non vengono eseguiti.",
  },
};

const projects: Project[] = en.projects.map((project) => ({
  ...project,
  ...projectText[project.slug]!,
  source: project.source.kind === "private" ? { ...project.source, note: "Repository privato, di proprietà di MemorAIz S.r.l." } : project.source,
}));

type RoleText = Pick<Role, "title" | "period" | "location" | "plain" | "bullets">;

const roleText: RoleText[] = [
  {
    title: "AI Software Engineer, tirocinio per la tesi magistrale",
    period: "feb 2026 - set 2026",
    location: "Bologna, Italia",
    plain: "Ho progettato e costruito RemindrAI, un servizio che i chatbot integrano per ricordare le cose ai propri utenti.",
    bullets: [
      "Un agente legge la chat e crea il promemoria con chiamate a tool, poi il servizio lo consegna per Email, WhatsApp, Telegram o Discord. Lo Student Assistant di H-FARM è stato il primo pilota.",
      "La consegna si può ripetere senza rischi: prese atomiche sul database, recupero di quelle scadute, deduplicazione per canale, backoff salvato nel database, dead-letter queue e webhook con firma verificata. La provano 25 test di fault injection su SQL reale.",
      "Il modello non controlla mai chi è l'utente o il tenant, quindi un prompt iniettato non può agire sui promemoria di qualcun altro. Il mio set di valutazione da 92 casi ha trovato regressioni reali nei prompt.",
      "Ogni organizzazione è isolata, con le proprie chiavi API salvate come hash, le proprie quote e l'esportazione e la cancellazione dei dati con audit. Per gli operatori c'è una console in Next.js.",
      "Ho costruito anche il MemorAIz Onboarding Assistant, un agente in produzione che intervista i nuovi clienti e compila dal vivo il profilo dell'azienda, con retrieval su pgvector.",
    ],
  },
  {
    title: "Machine Learning Intern, part-time (circa 240 ore)",
    period: "gen 2026 - apr 2026",
    location: "Lettonia (da remoto)",
    plain: "Ho costruito un modello che riconosce lo stesso prodotto alimentare in sette catene di supermercati in Italia.",
    bullets: [
      "Il modello è un classificatore XGBoost di coppie di prodotti, costruito su 81K record. Ha raggiunto il 97,5% di accuratezza e 0,995 di ROC-AUC su un set bilanciato di coppie mai viste.",
      "In cross-validation a 5 fold ha ottenuto il 97,6%, contro il 95,8% di una regressione logistica di riferimento, e l'ho confermato con ablation delle feature.",
      "Il job batch che ho costruito preseleziona i candidati con TF-IDF e applica controlli su marca e similarità. Ha valutato 24K prodotti senza etichetta e proposto abbinamenti da rivedere per 9,2K di essi.",
    ],
  },
  {
    title: "Technology Trainee, software e dati",
    period: "gen 2024 - ott 2024",
    location: "Karachi, Pakistan",
    plain: "Ho lavorato a rotazione tra sviluppo, database e sicurezza operativa in una compagnia assicurativa.",
    bullets: [
      "Ho costruito strumenti interni con React, ASP.NET Core, PHP e MySQL, e pipeline ETL su oltre 100K record.",
      "Ho ridotto i tempi di risposta del database di circa il 40% ottimizzando query SQL e stored procedure, e ho consegnato più di 15 report SSRS e Power BI.",
    ],
  },
];

const studyText: Study[] = [
  {
    degree: "Laurea magistrale in Automation Engineering",
    institution: "Alma Mater Studiorum, Università di Bologna, Italia",
    period: "ott 2024 - ott 2026",
    note: "Tesi: RemindrAI, sviluppato in MemorAIz S.r.l.",
  },
  {
    degree: "Scambio Erasmus+",
    institution: "University of Twente, Paesi Bassi",
    period: "set 2025 - gen 2026",
    note: "Machine Learning I e II, Deep Learning",
  },
  {
    degree: "Laurea in Electrical Engineering (BE)",
    institution: "NED University of Engineering and Technology, Karachi, Pakistan",
    period: "ott 2019 - ago 2023",
  },
  { degree: "Corsi AWS su AI, Bedrock e cloud", institution: "Corsi online", period: "2026" },
];

const group = (value: number) => String(value).replace(/\B(?=(\d{3})+$)/g, ".");

const words: Content["words"] = {
  skip: "Vai al contenuto",
  newTab: "si apre in una nuova scheda",
  switchTo: "English",
  theme: "Passa dal chiaro allo scuro, o al contrario",
  nav: "Principale",
  up: "Torna su",
  ways: {
    home: "Home",
    before: "Indietro",
    demo: "Demo",
    how: "Come funziona",
    results: "Risultati",
    next: "Avanti",
  },
  resume: "CV",
  resumeIn: { en: "in inglese", it: "in italiano" },
  opening: { says: "Il caffè non basta mai.", warns: "warning: tazza in overflow. verso lo stesso." },
  asides: {
    experience: "dove ho imparato che la produzione morde",
    work: "nessuna app di to-do. va bene, una ricorda le cose",
    about: "va a caffè. nessun fallback configurato",
    contact: "niente bot, grazie. so come sono fatti",
    missing: "ho guardato due volte. sarà la cache",
    jobs: ["almeno una volta è facile. una volta sola è il mestiere", "le cose difficili sono due: i nomi, e gli yogurt", "SELECT * FROM lezioni_imparate"],
    projects: [
      "cron, ma con le buone maniere",
      "fidarsi è bene, verificare è meglio",
      "quis custodiet ipsos custodes? sempre lui, ma due volte",
      "modello piccolo, niente gpu, niente scuse",
      "mai far fare i conti a un poeta",
      "una riunione che poteva essere un ciclo for",
    ],
    console: "hai aperto la console. sei dei nostri. il codice è su github",
    familiar: "ho letto la documentazione. certe pagine due volte",
    footer: "zero librerie di animazione. nessuno mi ha fermato",
  },
  cup: { name: "carburante", says: ["tutto è possibile", "chi l'ha scritto?", "ah. io", "vietato fare deploy", "torno subito"] },
  guess: {
    line: { before: "Un'AI non fa che indovinare", wrong: "sempre.", right: "la prossima parola." },
    start: "Scusa il ritardo, il",
    rounds: [
      [
        ["treno", 61],
        ["traffico", 27],
        ["cane", 11],
        ["marziano", 1],
      ],
      [
        ["era", 74],
        ["è", 19],
        ["partiva", 6],
        ["esplodeva", 1],
      ],
      [
        ["in ritardo", 70],
        ["cancellato", 24],
        ["in sciopero", 5],
        ["squisito", 1],
      ],
    ],
    steps: [
      "Ha letto tantissimo, quindi sa che cosa viene dopo di solito.",
      "Prende una parola probabile. Poi ricomincia.",
      "Non controlla mai se è vero. Quello è il mio lavoro.",
    ],
    odds: "percentuali inventate. come quasi tutte",
  },
  // The same word as at the start: in Italian it does for both.
  endings: {
    home: { before: "EOF. hai letto tutto.", wrong: "perché?", right: "rispetto." },
    "case-study": { before: "EOF. anche i limiti.", wrong: "perché?", right: "rispetto." },
  },
  hero: {
    greeting: `ciao, sono ${PERSON.name}, ${PERSON.title}.`,
    claim: [
      ["Costruisco ", 0],
      ["applicazioni LLM", 1],
      [" e i ", 0],
      ["sistemi backend", 2],
      [" che le rendono ", 0],
      ["affidabili", 3],
      [".", 0],
    ],
    portrait: `Ritratto di ${PERSON.name}`,
    caption: "Composto con le parole dei miei progetti.",
  },
  interview: {
    line: { before: "Tu parli.", wrong: "Tu compili il modulo.", right: "Il modulo si compila da solo." },
    asks: ["Allora, di che cosa vi occupate?", "E dove?"],
    answers: [
      ["", "Facciamo il pane", ", dal ", "1962", "."],
      ["", "Tre negozi", ", tutti a ", "Bologna", "."],
    ],
    profile: "Profilo dell'azienda",
    fields: [
      ["Attività", "Panificio"],
      ["Dal", "1962"],
      ["Negozi", "3"],
      ["Città", "Bologna"],
    ],
    made: "il panificio è inventato. l'agente è in produzione",
  },
  drawers: {
    line: { before: "Il database non è lento.", wrong: "Sta pensando.", right: "Lo è la domanda." },
    asked: ["Se chiedi male, apre tutti i cassetti.", "Se chiedi bene, sa quali lasciare chiusi."],
    waits: ["tutta l'attesa", "circa il 40% in meno"],
    made: "i cassetti sono un disegno. il 40% no",
  },
  same: {
    line: { before: "Sette negozi,", wrong: "sette yogurt.", right: "un solo yogurt." },
    found: "lo stesso, in 7 negozi",
    name: "Yogurt greco",
    made: "etichette inventate da me. i negozi fanno da soli",
  },
  week: {
    line: { before: "Te ne dimenticherai.", wrong: "Anche lui.", right: "Lui no." },
    ask: "Ricordami di chiamare la mamma domenica",
    board: ["VEN1620", "SAB0941", "DOM1800"],
    days: ["Venerdì: lo chiedi.", "Sabato: te lo dimentichi.", "Domenica: lui no."],
    notice: "Chiama la mamma.",
    once: "una volta sola. un robot che insiste non piace a nessuno",
  },
  layers: {
    line: { before: "Tu vedi una chat.", wrong: "È tutto qui.", right: "Il resto lo faccio io." },
    reply: "Certo.",
    tries: ["18:00 niente rete", "18:01 ancora niente rete", "18:03 inviato"],
    meant: [
      ["chiamare la mamma", "che cosa"],
      ["domenica", "quando"],
    ],
    names: [
      "quello che vedi",
      "quello che capisce che cosa intendevi",
      "quello che se ne ricorda fino a domenica",
      "quello che riprova quando il wifi muore",
      "quello che regge tutto il resto",
    ],
  },
  films: {
    remindrai: {
      line: { before: "Chiedi una volta.", wrong: "E speri.", right: "E arriva." },
      steps: [
        "Lo chiedi una volta, in una chat.",
        "Arriva il giorno. Il wifi no.",
        "Ci riprova. Non se la prende.",
        "Arriva a destinazione. Una volta sola, non tre.",
      ],
    },
    "self-correcting-rag": {
      line: { before: "Non lo sa,", wrong: "quindi se lo inventa.", right: "quindi va a cercarlo." },
      steps: [
        "Fai una domanda sui tuoi documenti.",
        "Li sfoglia tutti, così non devi farlo tu.",
        "Tiene i pochi che ne parlano.",
        "Risponde con quelli, poi si corregge i compiti da solo.",
      ],
    },
    "llm-as-judge": {
      line: { before: "Ogni giudice ha un preferito,", wrong: "tranne il mio.", right: "quindi scambio i posti." },
      steps: [
        "Due risposte. Il giudice AI ne preferisce una.",
        "Le due si scambiano di posto, e il giudice ricomincia.",
        "Vince la stessa? Allora vale.",
        "Vince l'altra? Allora al giudice piace solo chi arriva primo.",
      ],
    },
    "fastapi-niche-assistant": {
      line: { before: "Stesso elefante,", wrong: "zoo più grande.", right: "scatola più piccola." },
      steps: [
        "Questo è un piccolo modello linguistico. Piccolo, per un elefante.",
        "Gli ho insegnato una sola materia.",
        "Poi ho arrotondato i suoi numeri finché non è entrato in 1 GB.",
        "Ora gira senza scheda grafica.",
      ],
    },
    "ai-workflow-assistant": {
      line: { before: "Entra un pasticcio,", wrong: "esce un pasticcio.", right: "esce una risposta." },
      steps: [
        "Porti un foglio di calcolo e una domanda.",
        "L'AI decide quali conti servono.",
        "I conti li fa codice testato. All'AI è vietato.",
        "Ogni numero nelle conclusioni viene controllato prima che tu lo legga.",
      ],
    },
    "multi-agent-research-team": {
      line: { before: "Tre AI, un lavoro,", wrong: "nove riunioni.", right: "nessuna riunione." },
      steps: [
        "La prima cerca sul web.",
        "La seconda scrive gli esempi.",
        "La terza mette insieme il report.",
        "Ogni link viene confrontato con quello che la ricerca ha trovato.",
      ],
    },
    dominoes: {
      line: { before: "Una piccola modifica.", wrong: "È solo una riga.", right: "Indovina che cosa è andato storto." },
      steps: ["Cambio una piccola cosa.", "Cade il login. Poi il negozio. Poi il venerdì sera di tutti.", "Quella colorata è un test. Si ferma lì."],
    },
    duck: {
      line: { before: "Quando sono bloccato, chiedo", wrong: "a un'AI.", right: "a una papera." },
      steps: ["Le spiego il problema, ad alta voce.", "A metà strada mi accorgo da solo dell'errore.", "Non si prende mai il merito. Da vera senior."],
    },
    pisa: {
      line: { before: "Non è un bug.", wrong: "Non è mai successo.", right: "È una funzionalità." },
      steps: [
        "Ha cominciato a pendere mentre la costruivano ancora.",
        "Tra una pausa e l'altra, la correzione ha richiesto 800 anni.",
        "Ora si fa la fila per vedere il bug.",
      ],
    },
  },
  homework: {
    line: { before: "Fidati.", wrong: "Sono un'AI.", right: "Fammi vedere dove." },
    question: "Quanto dura la garanzia?",
    answers: [
      ["Due anni.", "pagina 4"],
      ["Copre l'acqua.", "pagina 9"],
      ["Copre i vulcani.", ""],
      ["Dei vulcani non parla.", "meglio"],
    ],
    who: "chi lo dice?",
    passed: "nei miei test il primo tentativo è sempre passato. controllo lo stesso",
  },
  longer: {
    line: { before: "Vince la risposta più lunga.", wrong: "Ne sa di più.", right: "È solo più lunga." },
    question: "L'acqua è bagnata?",
    short: "Sì.",
    long: [
      "Che bella domanda.",
      "L'acqua affascina le persone da migliaia di anni.",
      "Si può guardare la cosa in molti modi, e ognuno ha i suoi meriti.",
      "È importante notare che dipende.",
      "In conclusione: sì.",
    ],
    flag: "più lunga. migliore?",
    steps: [
      "Due risposte che dicono la stessa cosa.",
      "Un giudice AI può dare più punti a quella che non finisce mai.",
      "La mia libreria alza una bandierina: questa va guardata due volte.",
    ],
  },
  rounded: {
    line: { before: "Pi greco è 3,14.", wrong: "Chiedi a un matematico.", right: "Più o meno." },
    point: ",",
    steps: [
      "Un modello linguistico è una lista lunghissima di numeri.",
      "Di ognuno ho tenuto l'inizio e ho buttato il resto.",
      "Un quarto delle cifre, e i miei test non sono riusciti a misurare la differenza.",
    ],
    caveat: "4 bit al posto di 16, su domande messe insieme da me. nessun umano ha corretto le risposte",
  },
  checked: {
    line: { before: "Suona giusto.", wrong: "Quindi è giusto.", right: "Io rifaccio i conti." },
    report: "Che cosa ha scritto l'AI",
    said: [
      ["A maggio le vendite sono cresciute del", "12%", ".", ""],
      ["Roma ha venduto di più:", "4.120", ".", ""],
      ["I resi sono calati del", "90%", ".", "9%"],
    ],
    receipt: "Che cosa è stato contato",
    sums: [
      ["Maggio", "+12%"],
      ["Roma", "4.120"],
      ["Resi", "-9%"],
    ],
    caveat: "il negozio è inventato. il controllo legge i numeri, non le parole intorno",
  },
  traced: {
    line: { before: "Cita la fonte.", wrong: "A me sembra vera.", right: "Io vado a vedere." },
    report: "Il report rimanda a",
    links: ["wiki.example/locks", "docs.example/queues", "blog.example/retries", "docs.example/exactly-what-you-need"],
    found: "La ricerca ha trovato",
    pages: ["docs.example/queues", "blog.example/retries", "wiki.example/locks", "news.example/outage"],
    flag: "mai trovato",
    steps: [
      "La ricerca annota ogni indirizzo che trova.",
      "Ogni link del report deve essere uno di quelli.",
      "Se non lo è, è inventato, per quanto sembri perfetto. Viene segnalato.",
    ],
    caveat: "indirizzi inventati. questo controllo non legge che cosa dice la pagina",
  },
  captcha: {
    line: { before: "Dimostra di essere umano.", wrong: "Bip.", right: "Buona fortuna." },
    ask: "Seleziona tutti i riquadri con",
    what: "semafori",
    steps: ["Questi quattro, senza dubbio.", "Ma il palo. Il palo conta?", "Nessuno lo sa. I robot passano lo stesso."],
    fail: "lavoro con l'ai, e questi li sbaglio",
  },
  turn: { before: "Basta parlare di me.", wrong: "Tocca a me.", right: "Tocca a te." },
  brief: {
    line: { before: "Troppo lungo?", wrong: "Non l'ho letto.", right: "Eccolo in una pagina." },
    status: "Disponibilità",
    location: "Dove vivo",
    authorization: "Autorizzazione al lavoro",
    languages: "Lingue",
  },
  work: {
    title: "Progetti scelti",
    intro:
      "Ogni progetto ha un caso di studio con il problema, l'architettura, come l'ho provato e che cosa ancora non sa fare, tanto lo scopriresti lo stesso.",
    caseStudy: "Caso\u00a0di studio",
    source: "Codice",
    demo: "Demo",
    of: "di",
  },
  scenes: {
    remindrai: {
      ask: "tu: ricordami l'affitto venerdì",
      days: ["lun", "mar", "mer", "gio", "ven"],
      channels: ["Email", "WhatsApp", "Telegram", "Discord"],
      due: "oggi scade l'affitto",
    },
    retrieval: {
      ask: "tu: quanto dura la garanzia?",
      page: "pag.",
      pages: ["orari di apertura", "due anni dall'acquisto", "costi di consegna", "conserva lo scontrino", "storia dell'azienda"],
      yes: "sì",
      answer: "risposta: due anni, con scontrino",
      checked: "verificata sulle pagine 2 e 4",
    },
    judge: {
      ask: "come si fa un uovo sodo?",
      name: "risposta",
      one: ["acqua bollente,", "8 minuti, poi", "acqua fredda"],
      two: ["le uova sono", "un'ottima fonte", "di proteine"],
      first: "prima prova   meglio la 1",
      again: "invertite     ancora la 1",
    },
    small: { big: "un grande modello di AI", small: "lo stesso modello, rimpicciolito", runs: "gira su un normale computer" },
    sheet: {
      ask: "in che mese si è venduto di più?",
      months: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set"],
      answer: "risposta: agosto",
    },
    team: {
      ask: "come fanno i chatbot a ricordare?",
      jobs: ["cerca sul web", "scrive gli esempi", "scrive il report"],
      result: "un report con fonti da controllare",
    },
  },
  about: {
    education: "Formazione",
    skills: "Competenze",
    skillsIntro:
      "Tutto quello che c'è qui è usato in un progetto o in un lavoro di questo sito, tranne l'ultimo gruppo: quelle competenze le conosco dai corsi universitari o dal traineeship, e qui non c'è niente che le mostri.",
    familiar: "Conosciute, non mostrate qui",
  },
  contact: {
    intro: 'Scrivimi per una posizione, un progetto o una collaborazione. Rispondo a tutti i messaggi, anche a quelli che iniziano con "una domanda veloce".',
    email: "La legge un essere umano. Io.",
    linkedin: "La versione di me in giacca.",
    github: "La versione di me che scrive i test.",
  },
  form: {
    labels: { name: "Nome", email: "Email", subject: "Oggetto", message: "Messaggio" },
    required: "Tutti i campi sono obbligatori. Sì, anche l'oggetto.",
    privacy: "Privacy",
    count: (typed, max) => `${group(typed)} / ${group(max)} caratteri`,
    submit: "Invia il messaggio",
    sending: "Invio in corso...",
    slow: "L'invio è ancora in corso. Il server se la prende comoda.",
    sent: "Grazie, il messaggio è partito. Risponderò per email.",
    interaction: "Completa il controllo sopra il pulsante, poi invia di nuovo.",
    pending: "Il controllo contro i bot non è ancora finito. Riprova tra un momento.",
    unavailable: "Non è stato possibile caricare il controllo contro i bot.",
    limited: "Troppi messaggi da questa rete. Prenditi un caffè e riprova tra 15 minuti.",
    failed: "In questo momento non è stato possibile inviare il messaggio. Non sei tu, è il server.",
    timeout: "Il server ha impiegato troppo tempo a rispondere.",
    unreachable: "Non è stato possibile raggiungere il server. Controlla la connessione e riprova.",
    orEmail: "Puoi anche scrivermi a",
    refusedField: "Questo campo non è stato accettato. Controllalo e invia di nuovo.",
    refusedCheck: "Il controllo contro i bot non è riuscito. Invia di nuovo.",
    errors: {
      required: () => "Da compilare",
      long: (_, max) => `Al massimo ${group(max)} caratteri`,
      email: (typed) => (typed.includes("@") ? "Indirizzo non valido" : "Manca la @"),
      refused: "Da controllare",
    },
  },
  privacy: {
    title: "Il tuo messaggio resta privato",
    inbox: "Arriva nella mia casella tramite Resend, un servizio di invio email. Questo sito non ne conserva una copia.",
    limit: "Per evitare abusi, il sito annota quando la tua rete invia un messaggio e lo dimentica dopo 15 minuti.",
    check:
      "Cloudflare Turnstile controlla che a inviare il modulo sia una persona, usando segnali come l'indirizzo IP e il browser. Non legge quello che scrivi.",
    cookies: "Questo sito non usa cookie e non traccia nessuno tra siti diversi. Cloudflare Web Analytics conta le visite alle pagine senza identificarti.",
    language: "Se scegli una lingua o un tema di colori, il browser se lo ricorda. La scelta non viene inviata a nessuno.",
    delete: "Per far cancellare un messaggio, scrivi a",
    close: "Ho capito",
  },
  footer: { source: "il codice di questo sito", email: "con un'email" },
  study: {
    pipeline: (title) => `Come funziona ${title}, in ordine`,
    role: "Il mio ruolo",
    stack: "Stack",
    links: "Link",
    glance: "In breve",
    parts: { problem: "Il problema", does: "Che cosa fa", result: "Com'è andata", catch: "Il rovescio della medaglia" },
    use: "Come si usa",
    how: "Come funziona",
    results: "Funziona davvero?",
    limits: "Che cosa non sa fare",
    asides: {
      glance: "tl;dr, per chi ha una vita",
      use: "il manuale che nessuno legge, ma in film",
      how: "niente magia. ho controllato",
      results: "in teoria sì. ecco la pratica",
      limits: "problemi noti, ovvero i miei fine settimana",
    },
    fold: "Sotto il cofano",
    foldAside: "per chi queste cose le costruisce. serve un caffè",
    film: (title) => `Come si usa ${title}, un breve film senza audio`,
    play: "Guarda il film",
    rest: {
      public: "Questa era la versione breve. Quella lunga, con ogni decisione e ogni test, è su GitHub:",
      private: "Questa era la versione breve. Il codice è di MemorAIz e resta privato, ma ne parlo volentieri:",
      ask: "chiedimi",
    },
  },
  missing: {
    wall: { before: "404:", word: "non trovata." },
    title: "Questa pagina non esiste.",
    says: "L'indirizzo potrebbe essere sbagliato, o la pagina potrebbe essere stata spostata. La barra qui sotto conosce la strada. Almeno lei.",
  },
  broken: { text: "Non è stato possibile mostrare questa parte della pagina. Sul mio computer funzionava.", reload: "Ricarica la pagina" },
};

const shownSkills = {
  names: ["Linguaggi", "Sistemi LLM", "Framework", "Dati", "Consegna"],
  // Only the skills that are phrases; a product's name is the same.
  skills: {
    "Tool calling and agents": "Tool calling e agenti",
    "Retrieval (hybrid BM25 and vector)": "Retrieval (ibrido BM25 e vettoriale)",
    "LLM evaluation and LLM-as-judge": "Valutazione di LLM e LLM-as-judge",
    "Structured outputs": "Output strutturati",
    "Prompt-injection-aware design": "Progettazione contro la prompt injection",
    "LoRA fine-tuning and GGUF quantization": "Fine-tuning LoRA e quantizzazione GGUF",
    "PyTorch, Transformers and PEFT": "PyTorch, Transformers e PEFT",
  } as Record<string, string>,
  shownIn: [
    "Tutti i progetti. RemindrAI è in TypeScript e SQL, gli altri cinque soprattutto in Python",
    "RemindrAI, Self-Correcting RAG, LLM-as-Judge, FastAPI Niche Assistant",
    "Ogni caso di studio elenca il suo stack. PyTorch viene dall'addestramento del fine-tuning",
    "RemindrAI, Self-Correcting RAG, AI Workflow Assistant, Fruugle",
    "Ogni progetto è in produzione e testato in CI. Questo sito gira su Cloudflare Workers",
  ],
};

export const it: Content = {
  locale: "it",
  person: {
    title: PERSON.title,
    status: "Disponibile per ruoli di AI, backend e ML engineering",
    location: "Bologna, Italia",
    workAuthorization: "Nessuna sponsorizzazione del visto necessaria in Italia",
    languages: [
      { name: "Inglese", level: "fluente" },
      { name: "Urdu", level: "madrelingua" },
      { name: "Italiano", level: "A2, verso B1" },
    ],
  },
  sections: [
    { id: "experience", label: "Esperienza" },
    { id: "work", label: "Progetti" },
    { id: "about", label: "Chi sono" },
    { id: "contact", label: "Contatti" },
  ],
  projects,
  experience: en.experience.map((role, index) => ({ ...role, ...roleText[index]! })),
  education: studyText,
  shownSkills: en.shownSkills.map((skillGroup, index) => ({
    name: shownSkills.names[index]!,
    skills: skillGroup.skills.map((skill) => shownSkills.skills[skill] ?? skill),
    shownIn: shownSkills.shownIn[index]!,
  })),
  familiarSkills: [
    "C# e ASP.NET Core (da trainee)",
    "PHP e MySQL (da trainee)",
    "SQL Server, SSRS e Power BI (da trainee)",
    "NumPy e OpenCV (corsi universitari)",
    "ROS 2, Gazebo e Nav2 (corsi universitari)",
  ],
  words,
};
