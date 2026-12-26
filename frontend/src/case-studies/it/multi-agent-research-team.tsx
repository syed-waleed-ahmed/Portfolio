import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Screenshot } from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, SECURITY.md, docs (ARCHITECTURE.md,
// DESIGN_DECISIONS.md, EVALUATION.md), evals/results/gpt-oss-120b, src
// (crew.py, agents.py, report.py, claims.py, providers.py, web/jobs.py) and
// CI run 51792404256 for the test counts.
const project = projectBySlug("multi-agent-research-team")!;

const flow: DiagramSpec = {
  width: 920,
  height: 370,
  nodes: [
    { id: "ui", label: "App React", note: "progressi live via SSE", x: 100, y: 60, kind: "actor" },
    { id: "api", label: "FastAPI", note: "un container, Render", x: 370, y: 60, width: 180 },
    { id: "db", label: "Postgres o SQLite", note: "job, eventi, heartbeat", x: 700, y: 60, width: 210, kind: "store" },
    { id: "research", label: "Ricerca", note: "da 2 a 6 ricerche web", x: 110, y: 200 },
    { id: "coding", label: "Codice", note: "senza tool", x: 360, y: 200, width: 160 },
    { id: "synthesis", label: "Sintesi", note: "'manager', senza tool", x: 610, y: 200 },
    { id: "check", label: "Controlli sul report", note: "link, parsing codice", x: 610, y: 320 },
    { id: "search", label: "Serper, Tavily", note: "ricerca, con fallback", x: 110, y: 320, kind: "external" },
    { id: "llm", label: "LLM via LiteLLM", note: "fallback per fase", x: 840, y: 200, width: 150, kind: "external" },
  ],
  edges: [
    { from: "ui", to: "api", label: "SSE", both: true },
    { from: "api", to: "db", label: "job, eventi", both: true },
    { from: "api", to: "research", label: "job runner", labelOffset: [-30, 4] },
    { from: "research", to: "coding", label: "appunti" },
    { from: "coding", to: "synthesis", label: "esempi" },
    { from: "synthesis", to: "check", label: "report", labelOffset: [32, 4] },
    { from: "research", to: "search", dashed: true },
    { from: "synthesis", to: "llm", dashed: true },
  ],
};

const RESULTS = [
  { what: "Punti attesi coperti", three: "65%", one: "69%", difference: "-0,040 (da -0,131 a +0,039)" },
  {
    what: "Affermazioni citate pienamente supportate dalla loro pagina",
    three: "32 su 127 (25%)",
    one: "55 su 165 (33%)",
    difference: "-0,084 (da -0,170 a +0,003)",
  },
  { what: "Token per report", three: "15.524", one: "5.046", difference: "3,1 volte tanti" },
];

export default function MultiAgentResearchTeamCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Unico autore: ho ricostruito un prototipo da riga di comando come piattaforma web online."
      glance={[
        {
          label: "Orchestrazione",
          value: "Una pipeline fissa di tre fasi: ricerca, codice, sintesi. Nessun agente delega a un altro; solo la fase di ricerca ha un tool.",
        },
        {
          label: "Controlli sul report",
          value:
            "I link devono essere URL che la ricerca ha davvero restituito, e i blocchi di codice devono superare il parsing. L'app non verifica che una fonte supporti l'affermazione che la cita; un'opzione da riga di comando sì. Il codice non viene mai eseguito.",
        },
        {
          label: "Resilienza",
          value:
            "Job persistiti, un controllo periodico degli heartbeat e un graceful drain al deploy; una fase che esaurisce i retry viene rieseguita su un modello di fallback.",
        },
        {
          label: "Qualità",
          value:
            "Misurata su dodici temi: tre agenti non hanno fatto meglio di un solo agente con lo stesso modello. In entrambi i casi la pagina citata supporta pienamente solo da un quarto a un terzo delle affermazioni citate.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problema",
          content: (
            <>
              <p>
                Inserisci un tema tecnico e ricevi un report con citazioni ed esempi di codice. La parte difficile era far girare agenti veri su piani gratuiti,
                dove rate limit e riavvii sono la norma, e tenere in piedi la demo.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Architettura",
          content: (
            <>
              <Figure caption="Un solo container serve l'app, l'API e lo stream di eventi; le tre fasi vengono eseguite in ordine nel thread di un job.">
                <Diagram
                  spec={flow}
                  title="Architettura di Multi-Agent Research Team"
                  description="Un'app React invia un tema a un servizio FastAPI in un solo container su Render, che trasmette l'avanzamento in streaming tramite server-sent events. Il servizio salva job, eventi e heartbeat in Postgres o SQLite. Un job runner esegue tre fasi in ordine: Ricerca, che chiama la ricerca web di Serper o Tavily; Codice, senza tool; e Sintesi, senza tool. Tutte le fasi chiamano un modello linguistico tramite LiteLLM con un fallback per fase, e il report finito passa per i controlli sui link e sul codice."
                />
              </Figure>
              <p>
                Le fasi sono agenti CrewAI, ma non vengono eseguite come una crew che si pianifica da sola. Ogni task viene eseguito per conto proprio, in un
                ordine fisso, con la delega e l&apos;esecuzione di codice disattivate e un limite di 6.000 caratteri a ciò che una fase passa alla successiva.
                L&apos;agente di ricerca è l&apos;unico con un tool: una ricerca web con un budget di due, quattro o sei chiamate a seconda della profondità
                richiesta. Entro quel budget decide da solo che cosa cercare.
              </p>
              <p>
                Gli eventi vengono scritti nel database e trasmessi in streaming al browser, e un browser che si riconnette riprende dall&apos;ultimo evento che
                ha visto. I job vengono salvati prima di partire; un heartbeat ogni 15 secondi e un controllo ogni 30 segnano come interrotto un job rimasto in
                silenzio per 90 secondi, i job in coda vengono ripresi dopo un riavvio, e un deploy lascia ai job in esecuzione circa 80 secondi per finire.
              </p>
              <Figure caption="Un'esecuzione completata, con i tempi, le ricerche e le richieste al modello di ogni fase.">
                <Screenshot
                  image="research-team"
                  alt="Una ricerca completata sui database vettoriali per la retrieval-augmented generation: gli agenti di ricerca, codice e manager, ciascuno segnato come completato, con i rispettivi tempi, ricerche web e richieste al modello, accanto alla quota del piano gratuito."
                />
              </Figure>
            </>
          ),
        },
        {
          id: "decisions",
          title: "Decisioni e compromessi",
          content: (
            <ul>
              <li>
                <strong>Una pipeline invece di una crew che si organizza da sola.</strong> Una crew che decide i propri passi è più difficile da contenere nei
                costi e più difficile da recuperare a metà esecuzione. Eseguire ogni fase separatamente significa che una fase fallita si può ritentare, o
                rieseguire su un altro modello, senza ricominciare da capo.
              </li>
              <li>
                <strong>Un thread pool invece di Celery o di un servizio di code.</strong> Un solo container su un piano gratuito non ha spazio per un broker,
                quindi la coda è il database.
              </li>
              <li>
                <strong>Fallback per fase.</strong> Ogni chiamata al modello fa retry con backoff, jitter e il Retry-After del provider entro un budget di 60
                secondi; quando il budget si esaurisce, la fase corrente viene rieseguita sul modello configurato successivo e le fasi seguenti restano su
                quello. Il codice supporta Groq, Gemini, OpenRouter, endpoint compatibili con OpenAI e Ollama; il fallback della demo online è un secondo
                modello Groq, più piccolo.
              </li>
              <li>
                <strong>Quote che mantengono gratuita la demo.</strong> Dieci esecuzioni per visitatore e venti in totale al giorno, una in corso alla volta e
                cinque in coda.
              </li>
            </ul>
          ),
        },
        {
          id: "evaluation",
          title: "Valutazione",
          content: (
            <>
              <p className="callout">
                La valutazione non ha trovato alcun vantaggio di tre agenti rispetto a uno. L&apos;agente singolo ha ottenuto un punteggio leggermente più alto
                con un terzo dei token, ma la differenza è troppo piccola per dire che sia migliore.
              </p>
              <p>
                La valutazione ha 12 temi con 70 punti attesi, ciascuno preso da una fonte indicata per nome, prima che i report venissero scritti. Un modello
                giudice di un&apos;altra famiglia valuta quanti punti copre un report e se le pagine citate lo supportano. La baseline è un agente singolo con
                lo stesso modello e lo stesso budget di ricerca, e serve a verificare se vale la pena usare tre agenti.
              </p>
              <DataTable caption="Entrambi i sistemi su 12 temi, dicembre 2026, con intervalli bootstrap al 95% sui temi">
                <thead>
                  <tr>
                    <th scope="col">Misura</th>
                    <th scope="col" className="num">
                      Tre agenti
                    </th>
                    <th scope="col" className="num">
                      Un agente
                    </th>
                    <th scope="col" className="num">
                      Differenza media (IC 95%)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {RESULTS.map((row) => (
                    <tr key={row.what}>
                      <th scope="row">{row.what}</th>
                      <td className="num">{row.three}</td>
                      <td className="num">{row.one}</td>
                      <td className="num">{row.difference}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <p>
                Entrambi gli intervalli includono lo zero. Le citazioni sono il punto debole di tutti e due i sistemi: da circa un quinto a un quarto delle
                affermazioni citate non è stato trovato nella pagina citata. Alcuni errori sono gravi. I tre agenti hanno descritto una terapia CRISPR come una
                terapia che usa un vettore virale.
              </p>
              <p>
                Il test è piccolo, con un solo report per sistema e tema, e nessuna persona ha valutato i report. Tutti i 24 report e ogni verdetto sono nel
                repository.
              </p>
              <p>A ogni esecuzione l&apos;app controlla meno di così, e ogni report lo dice nella sezione sulla metodologia:</p>
              <ul>
                <li>
                  <strong>Citazioni.</strong> Ogni link del report viene confrontato con gli URL che il tool di ricerca ha davvero restituito; i link che non
                  provengono dalla ricerca vengono segnalati. Questo intercetta gli URL inventati. Non verifica che una pagina recuperata dica ciò che il report
                  le attribuisce, e un controllo fallito non blocca il report. Da riga di comando, <code>--check-claims</code> apre le pagine citate e indica le
                  affermazioni che non supportano.
                </li>
                <li>
                  <strong>Codice.</strong> I blocchi Python passano per il parser, per confermare che siano sintatticamente validi. Non vengono mai eseguiti,
                  quindi un esempio che supera il parsing può comunque fallire.
                </li>
              </ul>
              <p>
                Il software attorno agli agenti è testato: 468 test del backend (due dei quali su Postgres), 60 test del frontend e 19 test end-to-end nel
                browser in CI, con una copertura del backend del 92%.
              </p>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Limiti e prossimi passi",
          content: (
            <ul>
              <li>Tre agenti costano il triplo dei token di uno e non è stato dimostrato che scrivano un report migliore.</li>
              <li>Una citazione mostra da dove viene un&apos;affermazione. La pagina potrebbe non supportarla del tutto.</li>
              <li>Un job interrotto a metà esecuzione viene segnato come fallito e non riprende dall&apos;ultima fase completata.</li>
              <li>C&apos;è una sola istanza, e il fallback della demo resta all&apos;interno di un unico provider.</li>
              <li>Prossimi passi: citazioni che la loro pagina supporti più spesso, e la ripresa di un job interrotto dall&apos;ultima fase terminata.</li>
            </ul>
          ),
        },
      ]}
    />
  );
}
