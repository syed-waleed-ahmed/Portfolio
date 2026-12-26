import CaseStudy from "@/components/case-study/CaseStudy";
import Traced from "@/components/case-study/Traced";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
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
      glance={{
        problem:
          "Un'AI che scrive un report può inventarsi le fonti, e un link inventato sembra buono quanto uno vero. In più le squadre di AI vanno di moda, e volevo sapere se valgono la spesa.",
        does: "Le dai un argomento e guardi il lavoro passare da un'AI all'altra finché c'è un report. Un link che la ricerca non ha mai restituito viene segnalato.",
        result:
          "Su 12 argomenti la squadra non ha fatto meglio di una sola AI, e per arrivarci ha consumato 3,1 volte il testo. È un test piccolo, e i voti li ha dati un'altra AI.",
        catch:
          "Un link vero non è una prova. Nello stesso test, solo un quarto di ciò che la squadra diceva con un link era confermato del tutto dalla pagina.",
      }}
      steps={[
        'Dai un argomento alla squadra. Questo è "How does coffee keep programmers awake?", cioè come fa il caffè a tenere svegli i programmatori.',
        "Tre agenti lavorano, uno dopo l'altro, e puoi seguirli tutti. Ci hanno messo 39 secondi, che il film mostra 7 volte più veloci.",
        "L'app cerca ogni link del report tra i risultati della ricerca, e ne trova 7 su 7.",
        "Hai il report, con le sue 10 fonti accanto.",
      ]}
      shows="Una registrazione della demo online, con il modello che risponde dal vivo. Un riscontro vuol dire che la ricerca ha trovato la pagina, non che qualcuno ha controllato ogni affermazione, e lo dice anche l'app. Per due volte il fornitore dell'AI ha chiesto al terzo agente di rallentare, e quell'attesa fa parte dei 39 secondi."
      scene={<Traced />}
      how={{
        plain: (
          <>
            <p>
              Pensa a una staffetta. Ogni agente prende il lavoro di chi c&apos;era prima, fa la sua parte e lo passa avanti. Nessuno discute il percorso,
              perché l&apos;ordine è fisso.
            </p>
            <p>
              Solo il primo può cercare sul web: due, quattro o sei volte, a seconda di quanto vuoi andare a fondo. Che cosa cercare lo decide da solo. Gli
              altri due lavorano con quello che ricevono, quindi c&apos;è un tetto a quanto può costare un report.
            </p>
            <p>
              Tutto gira su piani gratuiti, e su un piano gratuito il fornitore dell&apos;AI dice regolarmente: adesso no, troppe domande. Allora l&apos;agente
              aspetta e riprova. Se non basta, quella parte la prende un altro modello, e ciò che era già finito resta.
            </p>
          </>
        ),
        deep: (
          <>
            <Figure caption="Un solo container serve l'app, l'API e lo stream di eventi; le tre fasi vengono eseguite in ordine nel thread di un job.">
              <Diagram
                spec={flow}
                title="Architettura di Multi-Agent Research Team"
                description="Un'app React invia un argomento a un servizio FastAPI in un solo container su Render, che trasmette l'avanzamento in streaming tramite server-sent events. Il servizio salva job, eventi e heartbeat in Postgres o SQLite. Un job runner esegue tre fasi in ordine: Ricerca, che chiama la ricerca web di Serper o Tavily; Codice, senza tool; e Sintesi, senza tool. Tutte le fasi chiamano un modello linguistico tramite LiteLLM con un fallback per fase, e il report finito passa per i controlli sui link e sul codice."
              />
            </Figure>
            <p>
              Le fasi sono agenti CrewAI, ma non vengono eseguite come una crew che si pianifica da sola. Ogni task viene eseguito per conto proprio, con la
              delega e l&apos;esecuzione di codice disattivate e un limite di 6.000 caratteri a ciò che una fase passa alla successiva.
            </p>
            <p>
              Gli eventi vengono scritti nel database e trasmessi in streaming al browser, e un browser che si riconnette riprende dall&apos;ultimo evento che
              ha visto. I job vengono salvati prima di partire; un heartbeat ogni 15 secondi e un controllo ogni 30 segnano come interrotto un job rimasto in
              silenzio per 90 secondi, i job in coda vengono ripresi dopo un riavvio, e un deploy lascia ai job in esecuzione circa 80 secondi per finire.
            </p>
            <h3>Che cosa viene controllato in ogni report</h3>
            <ul>
              <li>
                <strong>Citazioni.</strong> Ogni link del report viene confrontato con gli URL che il tool di ricerca ha davvero restituito; i link che non
                provengono dalla ricerca vengono segnalati. Un controllo fallito non blocca il report. Da riga di comando, <code>--check-claims</code> apre le
                pagine citate e indica le affermazioni che non supportano.
              </li>
              <li>
                <strong>Codice.</strong> I blocchi Python passano per il parser, per confermare che siano sintatticamente validi.
              </li>
            </ul>
            <h3>Decisioni e compromessi</h3>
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
            </ul>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              I report li scrive. Se serva una squadra per farlo è un&apos;altra faccenda. Ho dato gli stessi 12 argomenti ai tre agenti e a uno solo con lo
              stesso modello, e avevo scritto prima che cosa deve dire un buon report. La squadra ha coperto il 65% di quei punti e l&apos;agente singolo il
              69%. Con così pochi argomenti è un pareggio.
            </p>
            <p>
              Insomma, ho costruito una squadra, l&apos;ho messa alla prova e non sono riuscito a dimostrare che batta un agente da solo. Molte squadre non
              vengono mai messe alla prova.
            </p>
            <p>
              Il punto debole di entrambi sono le fonti. Un&apos;altra AI ha aperto le pagine citate, e da circa un quinto a un quarto delle affermazioni non
              c&apos;era proprio. Nessuna persona ha valutato i report, quindi prendi i voti per quello che sono: l&apos;opinione di una macchina su
              un&apos;altra.
            </p>
          </>
        ),
        deep: (
          <>
            <p>
              La valutazione ha 70 punti attesi sui 12 argomenti, ciascuno preso da una fonte indicata per nome. Un modello giudice di un&apos;altra famiglia
              valuta quanti punti copre un report e se le pagine citate lo supportano. L&apos;agente singolo ha anche lo stesso budget di ricerca.
            </p>
            <DataTable caption="Entrambi i sistemi su 12 argomenti, dicembre 2026, con intervalli bootstrap al 95% sugli argomenti">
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
              Entrambi gli intervalli includono lo zero. Alcuni errori sono gravi: i tre agenti hanno descritto una terapia CRISPR come una terapia che usa un
              vettore virale. C&apos;è un solo report per sistema e argomento, e tutti i 24 report e ogni verdetto sono nel repository.
            </p>
            <p>
              Il software attorno agli agenti è testato: 468 test del backend (due dei quali su Postgres), 60 test del frontend e 19 test end-to-end nel browser
              in CI, con una copertura del backend del 92%.
            </p>
          </>
        ),
      }}
      limits={
        <ul>
          <li>Degli esempi di codice controlla la grammatica, ma non li esegue mai. Uno che sembra a posto può comunque non funzionare.</li>
          <li>Un lavoro interrotto a metà conta come fallito. Non riprende da dov&apos;era.</li>
          <li>C&apos;è un solo server, e il modello di riserva è dello stesso fornitore del primo. Se il fornitore è giù, la squadra ha il giorno libero.</li>
          <li>Per restare gratuita, la demo concede dieci report per visitatore e venti in tutto al giorno, uno alla volta, con cinque in coda.</li>
          <li>Prossimi passi: fonti che confermino più spesso quello che viene detto, e un lavoro che riprenda dall&apos;ultima parte finita.</li>
        </ul>
      }
    />
  );
}
