import CaseStudy from "@/components/case-study/CaseStudy";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Demo, Screenshot } from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, docs/architecture.md, docs/deployment.md,
// SECURITY.md, backend/app/agents (graph.py, verification.py, runner.py) and
// CI run 45018839209 on main (2026-11-22) for the test counts.
const project = projectBySlug("ai-workflow-assistant")!;

const graph: DiagramSpec = {
  width: 920,
  height: 380,
  nodes: [
    { id: "ui", label: "App Next.js", note: "Vercel", x: 100, y: 60, kind: "actor" },
    { id: "api", label: "FastAPI", note: "Render, un'istanza", x: 370, y: 60, width: 180 },
    { id: "db", label: "Postgres + storage", note: "Supabase: job, Parquet", x: 700, y: 60, width: 210, kind: "store" },
    { id: "plan", label: "Piano", note: "LLM sceglie max 8 tool", x: 110, y: 200 },
    { id: "tools", label: "Tool pandas", note: "16, deterministici", x: 360, y: 200, width: 180 },
    { id: "verify", label: "Verifica", note: "un tool è riuscito?", x: 650, y: 200 },
    { id: "report", label: "Report", note: "LLM, bozza strutturata", x: 650, y: 320 },
    { id: "ground", label: "Riscontro", note: "controlla i numeri", x: 360, y: 320, width: 180 },
    { id: "llm", label: "Groq", note: "gpt-oss-120b", x: 840, y: 260, width: 120, kind: "external" },
  ],
  edges: [
    { from: "ui", to: "api", label: "/api", both: true },
    { from: "api", to: "db", label: "job, dati", both: true },
    { from: "api", to: "plan", label: "thread worker", labelOffset: [-36, 4] },
    { from: "plan", to: "tools", label: "chiamate" },
    { from: "tools", to: "verify" },
    { from: "verify", to: "report" },
    { from: "report", to: "ground", label: "bozza" },
    { from: "ground", to: "report", label: "una correzione", curve: 54, labelOffset: [0, 14], dashed: true },
    { from: "report", to: "llm", dashed: true },
  ],
};

export default function AiWorkflowAssistantCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Unico autore: ho ricostruito un precedente prototipo da riga di comando come servizio web multiutente."
      glance={[
        {
          label: "Proprietà di sicurezza",
          value:
            "Niente di ciò che il modello scrive viene eseguito. Sceglie tra 16 tool pandas testati, e le colonne calcolate accettano solo operazioni aritmetiche.",
        },
        {
          label: "Controllo dei numeri",
          value:
            "Ogni numero nelle conclusioni del report deve corrispondere a un valore calcolato dai tool, entro mezza unità della sua ultima cifra; altrimenti il report viene corretto una volta e poi segnalato.",
        },
        {
          label: "Accuratezza",
          value:
            "Non ancora misurata su un test set. Un run registrato ha ricondotto alla fonte tutti i suoi 22 numeri. Questo mostra che il controllo funziona, ma non dice quanto spesso un report sia corretto.",
        },
        {
          label: "Costo per analisi",
          value:
            "Da 13.000 a 17.000 token e da 45 a 90 secondi sul piano gratuito di Groq, che consente all'incirca da 12 a 15 analisi al giorno per l'intero deploy.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problema",
          content: (
            <>
              <p>
                Se chiedi qualcosa su un foglio di calcolo a un modello linguistico, spesso ricevi una risposta scorrevole con numeri plausibili e sbagliati.
                Lasciare che il modello scriva ed esegua codice pandas risolve i calcoli, ma gli mette anche in mano un interprete, e in un servizio multiutente
                questo è un problema di sicurezza.
              </p>
              <p>
                Volevo che ogni numero letto da un utente fosse calcolato da codice testato. Il modello decide soltanto quali calcoli eseguire e come spiegarli.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Architettura",
          content: (
            <>
              <Figure caption="Il servizio (in alto) e il run LangGraph dietro a una singola analisi (in basso). Solo Piano e Report chiamano il modello.">
                <Diagram
                  spec={graph}
                  title="Architettura di AI Workflow Assistant"
                  description="Un'app Next.js su Vercel inoltra con un rewrite le richieste /api a un servizio FastAPI su Render, che prende in carico i job di analisi da Supabase Postgres e legge i dataset salvati in formato Parquet. Un thread worker esegue un grafo LangGraph: Piano, in cui il modello sceglie fino a otto tool; i tool pandas deterministici; Verifica, che controlla che un tool sia riuscito; Report, in cui il modello scrive una bozza strutturata usando Groq; e Riscontro, che controlla ogni numero e può rimandare indietro la bozza per una correzione."
                />
              </Figure>
              <p>
                Gli upload vanno direttamente al backend con un ticket firmato valido cinque minuti e vengono salvati in formato Parquet. Un&apos;analisi è una
                riga in Postgres: un worker la prende in carico con un update condizionale, ne aggiorna l&apos;heartbeat durante l&apos;esecuzione e la rimette
                in coda una volta se l&apos;heartbeat non è più recente; gli eventi di avanzamento vengono scritti in una tabella che il browser interroga in
                polling. Ogni run ha dei limiti: 16 chiamate a tool, cinque round, sette minuti e un budget di 7.600 token per richiesta.
              </p>
              <Figure caption="Un report completato sul dataset di esempio incluso, con il banner che conferma che i suoi numeri sono stati verificati.">
                <Screenshot
                  image="ai-workflow-assistant"
                  alt="Un report completato sul dataset di vendite incluso: la domanda posta, un banner che conferma che tutti i 29 numeri sono stati verificati rispetto ai risultati calcolati, i dettagli del run e un riepilogo."
                />
              </Figure>
              <Figure caption="Una registrazione senza audio dell'app su una copia locale, realizzata in due riprese di un unico report. Si carica il foglio di vendite incluso, si pone una domanda sull'andamento delle regioni, e l'elenco delle attività mostra il piano e cinque calcoli mentre vengono eseguiti. Il report si apre con un banner secondo cui tutti i 27 numeri corrispondono ai risultati calcolati, il che riguarda i numeri e non l'interpretazione. Il riferimento di una metrica chiave apre poi la tabella da cui proviene e la chiamata a tool che l'ha prodotta.">
                <Demo
                  name="ai-workflow-assistant"
                  label="Registrazione di un'analisi in AI Workflow Assistant, dal foglio caricato alle evidenze a sostegno di un numero"
                />
              </Figure>
            </>
          ),
        },
        {
          id: "verification",
          title: "Come viene controllato un numero",
          content: (
            <>
              <p>Dopo che il modello ha scritto la bozza di un report, un passaggio deterministico la rilegge:</p>
              <ol>
                <li>
                  Estrae ogni numero da titolo, riepilogo, nota sulla qualità dei dati, metriche chiave, conclusioni e anomalie, interpretando valute,
                  percentuali e migliaia, milioni e miliardi. Le raccomandazioni e i limiti dichiarati sono esclusi.
                </li>
                <li>Salta le date, i riferimenti alle evidenze, gli interi fino a 12 e gli anni di calendario.</li>
                <li>
                  Ogni numero rimanente deve corrispondere a un valore preso dal risultato di un tool andato a buon fine, dal profilo del dataset, da un
                  argomento di un tool o dalla domanda dell&apos;utente, entro mezza unità dell&apos;ultima cifra mostrata o entro lo 0,5%, se questo margine è
                  più ampio.
                </li>
                <li>
                  Se qualche numero non corrisponde e il tempo lo permette, il report viene rigenerato una volta con l&apos;elenco dei numeri non verificati;
                  altrimenti questi vengono segnalati nel report e il run risulta verificato solo in parte.
                </li>
              </ol>
              <p className="callout">
                Il controllo guarda solo da dove viene un numero. Un numero può passare perché coincide per caso con un valore che non c&apos;entra, i numeri
                ripetuti dalla domanda passano sempre, e le parole intorno a un numero non vengono controllate. Passerebbe anche un numero corretto associato
                alla regione sbagliata.
              </p>
            </>
          ),
        },
        {
          id: "security",
          title: "Sicurezza e affidabilità",
          content: (
            <ul>
              <li>
                Le password hanno un hash Argon2id; le sessioni sono token casuali in cookie HttpOnly, salvati solo come hash, con protezione CSRF di tipo
                double-submit.
              </li>
              <li>Il dataset o l&apos;analisi di un altro utente risponde 404, comportamento testato su 14 route.</li>
              <li>
                Il tipo degli upload è determinato dai byte, non dal nome, e i file sono controllati contro le zip bomb; le formule dei fogli di calcolo non
                vengono mai valutate, e negli export le celle che potrebbero diventare formule passano per un escape.
              </li>
              <li>
                Le colonne calcolate vengono trasformate in un albero sintattico che ammette solo operazioni aritmetiche, testato contro circa 30 payload di
                injection.
              </li>
              <li>Il servizio si rifiuta di partire con una configurazione di produzione non sicura.</li>
              <li>La CI esegue 594 test del backend sia su SQLite sia su Postgres e 144 test del frontend a ogni modifica.</li>
              <li>
                Un gruppo di test scrive 2.400 ordini di esempio in dieci notazioni, come quelle dei file statunitensi, italiani e tedeschi, e confronta 51
                numeri per notazione con risposte calcolate in Python puro: corrispondono tutti e 510. Questi test riguardano come i file vengono letti e
                calcolati. Non riguardano quale tool sceglie il modello.
              </li>
            </ul>
          ),
        },
        {
          id: "decisions",
          title: "Decisioni e compromessi",
          content: (
            <ul>
              <li>
                <strong>Tool fissi invece di codice generato.</strong> Una domanda che i 16 tool non riescono a esprimere non riceve risposta. Lo accetto, in
                cambio di non eseguire mai codice scritto da un modello.
              </li>
              <li>
                <strong>Polling invece di server-sent events.</strong> L&apos;avanzamento è una tabella che il browser interroga in polling. È più semplice da
                gestire dietro il rewrite di Vercel e aggiunge al massimo un intervallo di polling di ritardo.
              </li>
              <li>
                <strong>Nessun checkpointing di LangGraph.</strong> Un run che si interrompe torna in coda una volta e riparte da capo, il che è accettabile per
                run limitati a sette minuti.
              </li>
              <li>
                <strong>pandas per tutto.</strong> DuckDB sarebbe stato un secondo motore, con un proprio insieme di test.
              </li>
            </ul>
          ),
        },
        {
          id: "limitations",
          title: "Limiti e prossimi passi",
          content: (
            <ul>
              <li>Nessuna accuratezza misurata: non esiste un insieme di domande con report corretti già noti con cui confrontare i risultati.</li>
              <li>Il controllo dei numeri non guarda la formulazione né a che cosa un numero è associato.</li>
              <li>Un solo provider di modelli senza fallback, e un solo dataset per analisi.</li>
              <li>Mancano il reset della password, l&apos;autenticazione a più fattori e un audit log, e i rate limit sono per istanza.</li>
              <li>
                Prossimi passi: un piccolo gold set di domande sui dataset di esempio con risposte controllate a mano, per dare un punteggio sia ai numeri sia
                alle affermazioni che li riguardano.
              </li>
            </ul>
          ),
        },
      ]}
    />
  );
}
