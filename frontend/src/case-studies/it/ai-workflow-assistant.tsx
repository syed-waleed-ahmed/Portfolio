import CaseStudy from "@/components/case-study/CaseStudy";
import Checked from "@/components/case-study/Checked";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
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
      glance={{
        problem:
          "Se chiedi qualcosa su un foglio di calcolo a un'AI, spesso ricevi una risposta scorrevole con numeri plausibili e sbagliati. È brava con le parole, e per lei anche un'addizione è fatta di parole.",
        does: "Lascia che l'AI scelga i conti e scriva il report, e la tiene lontana dalla calcolatrice. Un numero delle conclusioni che non corrisponde a nessun risultato viene corretto o segnalato.",
        result:
          "Puoi risalire da ogni numero delle conclusioni al conto da cui viene. Quante volte un intero report sia giusto non l'ho ancora misurato, quindi non prometto niente.",
        catch: "Il controllo legge i numeri, non le frasi. Un numero giusto accanto alla regione sbagliata passerebbe, quindi leggere tocca ancora a te.",
      }}
      steps={[
        "Dagli un foglio di calcolo, o premi il pulsante per provare l'esempio: 2.400 righe di vendite inventate.",
        'Chiedi con parole tue. Qui: "Which region brings in the most money, and which one the least?", cioè quale regione incassa di più e quale di meno.',
        "L'AI scrive il suo piano e sceglie i conti, e il codice testato li fa sotto i tuoi occhi.",
        "Ogni cifra del report viene cercata nei risultati, e qui sono state trovate tutte e 9.",
        "Leggi la risposta: il Nord America incassa di più, 4.851.042,44, e l'America Latina di meno, 1.002.437,59, ognuna con la sua spunta.",
      ]}
      shows="Una registrazione di una copia sul mio computer, con il modello che risponde dal vivo. La domanda è facile, bastava un solo conto. La spunta dice che il numero è stato calcolato dal file, non che la conclusione è giusta. La demo online ti chiede prima di creare un account, e il film lo salta."
      scene={<Checked />}
      how={{
        plain: (
          <>
            <p>Pensa a un ristorante. L&apos;AI è il cameriere: prende l&apos;ordine, lo passa e descrive quello che esce. In cucina non può entrare.</p>
            <p>
              La cucina sono 16 calcoli che ho scritto e testato io, come totali, medie e la ricerca dei valori fuori dal comune. L&apos;AI sceglie da quel menù
              e da nient&apos;altro. Se la tua domanda ha bisogno di qualcosa che non c&apos;è, non ricevi risposta, e la preferisco a una risposta creativa.
            </p>
            <p>
              Quando il report è scritto, un programma lo rilegge e cerca ogni cifra tra i risultati. Se ne manca qualcuna, l&apos;AI ha una sola possibilità di
              riscriverlo. Quello che manca ancora dopo viene segnalato, dove lo puoi vedere.
            </p>
          </>
        ),
        deep: (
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
              riga in Postgres: un worker la prende in carico con un update condizionale, ne aggiorna l&apos;heartbeat durante l&apos;esecuzione e la rimette in
              coda una volta se l&apos;heartbeat non è più recente; gli eventi di avanzamento vengono scritti in una tabella che il browser interroga in
              polling. Ogni run ha dei limiti: 16 chiamate a tool, cinque round, sette minuti e un budget di 7.600 token per richiesta.
            </p>
            <h3>Come viene controllato un numero</h3>
            <p>Dopo che il modello ha scritto la bozza di un report, un passaggio deterministico la rilegge:</p>
            <ol>
              <li>
                Estrae ogni numero da titolo, riepilogo, nota sulla qualità dei dati, metriche chiave, conclusioni e anomalie, interpretando valute, percentuali
                e migliaia, milioni e miliardi. Le raccomandazioni e i limiti dichiarati sono esclusi.
              </li>
              <li>Salta le date, i riferimenti alle evidenze, gli interi fino a 12 e gli anni di calendario.</li>
              <li>
                Ogni numero rimanente deve corrispondere a un valore preso dal risultato di un tool andato a buon fine, dal profilo del dataset, da un argomento
                di un tool o dalla domanda dell&apos;utente, entro mezza unità dell&apos;ultima cifra mostrata o entro lo 0,5%, se questo margine è più ampio.
              </li>
              <li>
                Se qualche numero non corrisponde e il tempo lo permette, il report viene rigenerato una volta con l&apos;elenco dei numeri non verificati;
                altrimenti questi vengono segnalati nel report e il run risulta verificato solo in parte.
              </li>
            </ol>
            <p className="callout">
              Il controllo guarda solo da dove viene un numero. Un numero può passare perché coincide per caso con un valore che non c&apos;entra, e i numeri
              ripetuti dalla domanda passano sempre.
            </p>
            <h3>Sicurezza e affidabilità</h3>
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
            </ul>
            <h3>Decisioni e compromessi</h3>
            <ul>
              <li>
                <strong>Tool fissi invece di codice generato.</strong> Lasciare che il modello scriva ed esegua codice pandas risolve i calcoli, ma gli mette
                anche in mano un interprete, e in un servizio multiutente questo è un problema di sicurezza.
              </li>
              <li>
                <strong>Polling invece di server-sent events.</strong> È più semplice da gestire dietro il rewrite di Vercel e aggiunge al massimo un intervallo
                di polling di ritardo.
              </li>
              <li>
                <strong>Nessun checkpointing di LangGraph.</strong> Un run che si interrompe riparte da capo, il che è accettabile per run limitati a sette
                minuti.
              </li>
              <li>
                <strong>pandas per tutto.</strong> DuckDB sarebbe stato un secondo motore, con un proprio insieme di test.
              </li>
            </ul>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              I conti sì. In Italia 1.234 è più di mille e in America è poco più di uno, quindi ho scritto gli stessi ordini inventati in dieci notazioni e ho
              confrontato i risultati con risposte calcolate a parte: tutti e 510 i numeri erano giusti. Questo dice che il file viene letto e sommato bene, non
              che l&apos;AI scelga la somma giusta.
            </p>
            <p>
              Quante volte un intero report sia giusto, non lo so. Per scoprirlo serve un elenco di domande con risposte sicuramente corrette, e non l&apos;ho
              ancora fatto. Avrei potuto mettere qui una bella percentuale. Sarebbe stato l&apos;unico numero della pagina senza spunta.
            </p>
          </>
        ),
        deep: (
          <>
            <p>Che cosa è stato testato, e fin dove arriva:</p>
            <ul>
              <li>
                I 510 numeri sono 51 per ogni notazione, come quelle dei file statunitensi, italiani e tedeschi, su 2.400 ordini di esempio. Le risposte con cui
                sono confrontati sono calcolate in Python puro.
              </li>
              <li>La CI esegue 594 test del backend sia su SQLite sia su Postgres e 144 test del frontend a ogni modifica.</li>
              <li>
                Un&apos;analisi richiede da 13.000 a 17.000 token e da 45 a 90 secondi sul piano gratuito di Groq. A quella del film è bastata una sola chiamata
                a tool, ed è stata più veloce.
              </li>
            </ul>
          </>
        ),
      }}
      limits={
        <ul>
          <li>Legge un file alla volta e ha un solo fornitore di AI. Se quello è giù, è giù anche lui.</li>
          <li>
            Il piano gratuito che c&apos;è dietro consente all&apos;incirca da 12 a 15 analisi al giorno, per tutti i visitatori insieme. Conviene arrivare
            presto.
          </li>
          <li>
            Per ora non si può reimpostare una password dimenticata, non c&apos;è un secondo passaggio al login e non resta traccia di chi ha fatto che cosa.
          </li>
          <li>
            Prossimo passo: un piccolo gruppo di domande sui file di esempio con risposte controllate a mano, per dare un voto sia ai numeri sia a quello che ne
            viene detto. A quel punto ci sarà anche una percentuale.
          </li>
        </ul>
      }
    />
  );
}
