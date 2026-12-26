import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Demo, Screenshot } from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, docs/evaluation.md, docs/load-testing.md,
// docs/threat-model.md and ADRs 0001-0011, and a re-run of its retrieval
// evaluation on 2026-11-25 that reproduced every published figure.
const project = projectBySlug("self-correcting-rag")!;

const system: DiagramSpec = {
  width: 900,
  height: 410,
  nodes: [
    { id: "client", label: "Web UI, CLI", note: "sito statico, console", x: 110, y: 60, kind: "actor" },
    { id: "api", label: "Servizio FastAPI", note: "Render Free, Francoforte", x: 380, y: 60, width: 190 },
    { id: "pg", label: "Postgres + pgvector", note: "Neon: sessioni, upload", x: 720, y: 60, width: 210, kind: "store" },
    { id: "index", label: "Indice vettoriale", note: "NumPy, nell'immagine", x: 110, y: 200, kind: "store" },
    { id: "retriever", label: "Retriever ibrido", note: "BM25 + densa, RRF", x: 380, y: 200, width: 190 },
    { id: "guard", label: "Filtro di pertinenza", note: "LLM valuta ogni chunk", x: 720, y: 200, width: 210 },
    { id: "eval", label: "Verifica sulle fonti", note: "LLM valuta la risposta", x: 380, y: 340, width: 190 },
    { id: "gen", label: "Generatore", note: "LLM risponde dai chunk", x: 720, y: 340, width: 210 },
  ],
  edges: [
    { from: "client", to: "api", label: "domanda", both: true },
    { from: "api", to: "pg", label: "opzionale", both: true, dashed: true },
    { from: "api", to: "retriever", label: "query", labelOffset: [32, 4] },
    { from: "retriever", to: "index", label: "top 20 densi", both: true },
    { from: "retriever", to: "guard", label: "top 5 fusi" },
    { from: "guard", to: "gen", label: "chunk tenuti", labelOffset: [48, 4] },
    { from: "gen", to: "eval", label: "bozza", labelOffset: [0, -10] },
    { from: "eval", to: "gen", label: "critica, un retry", curve: 70, labelOffset: [0, 14], dashed: true },
  ],
};

const RETRIEVAL = [
  { k: "3", mode: "densa", recall: "0,950", hit: "0,967", mrr: "0,939", ndcg: "0,932" },
  { k: "3", mode: "ibrida", recall: "0,950", hit: "0,967", mrr: "0,958", ndcg: "0,946" },
  { k: "5", mode: "densa", recall: "0,967", hit: "0,983", mrr: "0,943", ndcg: "0,939" },
  { k: "5", mode: "ibrida", recall: "0,992", hit: "1,000", mrr: "0,966", ndcg: "0,965" },
];

const BOOTSTRAP = [
  { metric: "Recall@5", delta: "+0,025", ci: "da 0,000 a +0,067", split: "2 migliori, 0 peggiori" },
  { metric: "MRR@5", delta: "+0,023", ci: "da -0,010 a +0,061", split: "4 migliori, 2 peggiori" },
  { metric: "nDCG@5", delta: "+0,026", ci: "da -0,003 a +0,059", split: "5 migliori, 2 peggiori" },
  { metric: "MRR@3", delta: "+0,019", ci: "da -0,014 a +0,056", split: "3 migliori, 1 peggiore" },
];

const ANSWERS = [
  { mode: "Baseline (densa)", tokens: "688", latency: "441" },
  { mode: "Ibrida", tokens: "696", latency: "431" },
  { mode: "Con autocorrezione", tokens: "1.797", latency: "1.145" },
  { mode: "Agente con tool", tokens: "1.924", latency: "869" },
];

export default function SelfCorrectingRagCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Unico autore: progettazione, implementazione, valutazione e deploy."
      glance={[
        {
          label: "Retrieval",
          value:
            "Nel recall la ricerca ibrida non è mai peggiore di quella densa sul set di 60 domande, ed è migliore in due domande. Un bootstrap appaiato non distingue le due.",
        },
        {
          label: "Autocorrezione",
          value:
            "Nelle risposte valutate il primo tentativo è sempre passato, quindi la correzione non ha cambiato alcun esito, pur costando circa 2,6 volte i token.",
        },
        {
          label: "Sotto carico",
          value:
            "Nessun errore con 300 utenti simulati e uno stub al posto del modello; limitare ONNX a un solo thread ha portato la ricerca, su un runner da 0,1 CPU, da 990 ms a 7 ms di mediana.",
        },
        {
          label: "Gestione operativa",
          value:
            "Token bucket per client, un budget giornaliero, metriche Prometheus, OpenTelemetry opzionale e un threat model STRIDE, su hosting con piano gratuito.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problema",
          content: (
            <>
              <p>
                La forma più semplice di retrieval-augmented generation mette in un prompt i chunk più vicini e spera che la risposta si basi su quelli. A volte
                il retriever non trova il passaggio che contiene la risposta, e il modello risponde lo stesso, con la stessa scioltezza.
              </p>
              <p>
                Questo progetto aggiunge una fase di feedback su ciascun lato della generazione: un filtro di pertinenza che scarta i chunk fuori tema prima che
                il modello li veda, e un valutatore che confronta la risposta con le sue fonti e chiede una sola correzione quando il punteggio è basso. Dalla
                valutazione volevo sapere se queste fasi valgono quello che costano.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Architettura",
          content: (
            <>
              <Figure caption="Il percorso della query. Le tre fasi con LLM chiamano tutte lo stesso modello su Groq; Postgres è opzionale e contiene solo dati per sessione.">
                <Diagram
                  spec={system}
                  title="Architettura di Self-Correcting RAG"
                  description="Una web UI o una CLI invia una domanda a un servizio FastAPI, che può usare un Postgres opzionale con pgvector per sessioni e upload. Il servizio passa la query a un retriever ibrido che combina BM25 con la ricerca densa su un indice vettoriale NumPy e fonde i risultati in base al reciproco del rango. I primi cinque chunk vanno a un filtro di pertinenza, i chunk tenuti a un generatore e la bozza di risposta a una verifica sulle fonti, che può rimandare una critica al generatore per un solo retry."
                />
              </Figure>
              <ul>
                <li>
                  <strong>Retrieval.</strong> La ricerca densa per similarità del coseno e un&apos;implementazione di BM25 scritta da zero restituiscono
                  ciascuna i propri primi 20 risultati; la reciprocal rank fusion li unisce e ne tiene cinque.
                </li>
                <li>
                  <strong>Filtro di pertinenza.</strong> Una sola chiamata LLM in batch dà un punteggio a ogni chunk e tiene quelli da 0,3 in su. È fail-open: i
                  chunk rimasti senza punteggio vengono tenuti e, se il filtro li scarta tutti, si usa il risultato grezzo del retrieval.
                </li>
                <li>
                  <strong>Generazione e valutazione.</strong> Il valutatore dà un punteggio alla bozza: da 0,7 in su viene restituita, altrimenti il generatore
                  riceve la sua risposta precedente e la critica per un altro tentativo, e viene restituita la migliore delle due.
                </li>
                <li>
                  <strong>Modalità agente.</strong> Un planner con tool (ricerca, una calcolatrice, SQL in sola lettura, un fetch web con allow-list e una
                  reindicizzazione soggetta ad approvazione) per le domande a cui il solo retrieval non può rispondere.
                </li>
              </ul>
              <Figure caption="La scheda Ask della demo, con la modalità di risposta e l'ambito di ricerca che chi la visita può scegliere.">
                <Screenshot
                  image="self-correcting-rag"
                  alt="La scheda Ask della demo: una domanda su che cosa fa scattare l'autocorrezione, la modalità di risposta e l'ambito di ricerca, alcune domande di esempio e lo stato dell'API con le esecuzioni dal vivo rimaste per oggi."
                />
              </Figure>
              <Figure caption="Una registrazione senza audio della demo online. Una domanda di esempio viene eseguita dal vivo: vengono recuperati cinque chunk, il guardrail li tiene tutti e cinque e il valutatore, a sua volta un LLM, dà 1,00 alla prima risposta, quindi non serve alcuna correzione. La scheda Agent risponde poi a una domanda sul catalogo dei documenti con una query SQL in sola lettura e mostra la query che ha eseguito.">
                <Demo name="self-correcting-rag" label="Registrazione di una domanda dal vivo e di un'attività dell'agente nella demo di Self-Correcting RAG" />
              </Figure>
            </>
          ),
        },
        {
          id: "decisions",
          title: "Decisioni e compromessi",
          content: (
            <>
              <p>Il repository documenta undici decisioni di architettura. Queste sono quelle che ho misurato o che determinano come gira il servizio:</p>
              <ul>
                <li>
                  <strong>Embedding con ONNX invece di torch.</strong> Lo stesso modello MiniLM, usato tramite fastembed, ha avuto un picco di memoria di 211 MB
                  invece di 428 MB e ha risposto in 3,0 ms invece di 12,3 ms per query, con vettori identici. In CI l&apos;immagine messa in produzione, da 296
                  MB, ha un picco di 210 MB, entro i 512 MB del piano gratuito.
                </li>
                <li>
                  <strong>Una scansione esatta per sessione invece di un indice HNSW.</strong> Un indice approssimato può restituire meno di k risultati, senza
                  segnalarlo, quando un filtro elimina la maggior parte dei candidati; con upload per sessione così piccoli, la ricerca esatta è sia corretta
                  sia abbastanza veloce.
                </li>
                <li>
                  <strong>Streaming dell&apos;avanzamento per fase, non dei token della risposta.</strong> La risposta viene valutata prima di essere mostrata,
                  quindi lo streaming dei token farebbe vedere un testo che potrebbe essere sostituito. L&apos;interfaccia trasmette invece in streaming quale
                  fase è in corso.
                </li>
                <li>
                  <strong>Niente Redis.</strong> Rate limit e budget vivono nel processo, e in Postgres quando è configurato, perché una cache in hosting su un
                  piano gratuito è un rischio di costi. Il prezzo da pagare è che i limiti si azzerano al riavvio.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "evaluation",
          title: "Valutazione",
          content: (
            <>
              <h3>Retrieval</h3>
              <p>
                Il golden set è composto da 60 domande su 16 documenti (29 chunk), 25 lessicali e 35 semantiche, con la pertinenza etichettata per documento. I
                documenti e le domande sono stati scritti per questo progetto dallo stesso autore, cosa che il repository dichiara come limite principale: i
                valori assoluti sono ottimistici.
              </p>
              <DataTable caption="Una sola esecuzione deterministica; ripetuta il 25/11/2026, ha riprodotto ogni valore">
                <thead>
                  <tr>
                    <th scope="col">k</th>
                    <th scope="col">Modalità</th>
                    <th scope="col" className="num">
                      Recall
                    </th>
                    <th scope="col" className="num">
                      Hit rate
                    </th>
                    <th scope="col" className="num">
                      MRR
                    </th>
                    <th scope="col" className="num">
                      nDCG
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {RETRIEVAL.map((row) => (
                    <tr key={row.k + row.mode}>
                      <td>{row.k}</td>
                      <td>{row.mode}</td>
                      <td className="num">{row.recall}</td>
                      <td className="num">{row.hit}</td>
                      <td className="num">{row.mrr}</td>
                      <td className="num">{row.ndcg}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <p>
                In media la ricerca ibrida vince a k=5. Domanda per domanda, il guadagno è più piccolo. Un bootstrap appaiato sulle 60 domande (10.000
                ricampionamenti) dà queste differenze, ibrida meno densa:
              </p>
              <DataTable caption="Ibrida meno densa, con intervalli bootstrap al 95%">
                <thead>
                  <tr>
                    <th scope="col">Metrica</th>
                    <th scope="col" className="num">
                      Differenza
                    </th>
                    <th scope="col" className="num">
                      Intervallo al 95%
                    </th>
                    <th scope="col">Domande</th>
                  </tr>
                </thead>
                <tbody>
                  {BOOTSTRAP.map((row) => (
                    <tr key={row.metric}>
                      <th scope="row">{row.metric}</th>
                      <td className="num">{row.delta}</td>
                      <td className="num">{row.ci}</td>
                      <td>{row.split}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <p className="callout">
                Ogni stima è a favore della ricerca ibrida, ma nessun intervallo esclude lo zero e il guadagno di recall è di due domande; su MRR e nDCG
                l&apos;ibrida è stata peggiore in due domande, oltre che migliore in altre. Le etichette sono per documento, e questo avvantaggia la ricerca
                densa in una domanda: a k=5 le viene accreditato un chunk del documento giusto che non contiene la risposta. Quello che posso dire è che
                l&apos;ibrida non ha mai fatto peggio nel recall e ha aiutato nelle domande lessicali. Il set è troppo piccolo per dire di più.
              </p>

              <h3>Risposte e autocorrezione</h3>
              <p>
                Otto domande a cui i documenti permettono di rispondere sono state eseguite in ogni modalità con k=3. Ogni modalità le ha superate tutte e otto,
                con un punteggio del giudice di 1,00 e una copertura completa delle parole chiave, quindi il confronto si riduce al costo:
              </p>
              <DataTable caption="Media per risposta, otto domande, Groq">
                <thead>
                  <tr>
                    <th scope="col">Modalità</th>
                    <th scope="col" className="num">
                      Token
                    </th>
                    <th scope="col" className="num">
                      Latenza (ms)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ANSWERS.map((row) => (
                    <tr key={row.mode}>
                      <th scope="row">{row.mode}</th>
                      <td className="num">{row.tokens}</td>
                      <td className="num">{row.latency}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <ul>
                <li>
                  L&apos;autocorrezione non ha mai cambiato un esito, perché il primo tentativo è sempre passato. Ha aggiunto solo una verifica sulle fonti, a
                  circa 2,6 volte i token e la latenza.
                </li>
                <li>
                  In un piccolo set di domande difficili, le due a cui si poteva rispondere sono fallite a k=3 in entrambe le modalità provate (baseline densa e
                  con autocorrezione) e sono passate con il retrieval ibrido a k=5. Il collo di bottiglia era il retrieval. A tutte e quattro le domande senza
                  risposta nei documenti il sistema ha rifiutato di rispondere.
                </li>
                <li>
                  Il giudice ha dato 1,00 a ogni risposta, compresi i rifiuti a domande a cui si poteva rispondere. Misura la fedeltà e non dice niente sulla
                  completezza. È anche lo stesso modello del generatore, il che fa apparire entrambi migliori.
                </li>
              </ul>

              <h3>Sotto carico</h3>
              <p>
                I test di carico con Locust sostituiscono il modello con uno stub da 300 ms, quindi misurano il servizio, non Groq. In locale non ci sono stati
                errori con 20, 100 o 300 utenti (rispettivamente 9,6; 47,1 e 135,6 richieste al secondo), con il ginocchio della curva tra 100 e 300 utenti. Su
                un runner di CI limitato a 0,1 CPU, le latenze di ricerca di due esecuzioni differivano di un fattore 50; limitare ONNX Runtime a un solo thread
                ha risolto il problema, portando la mediana da 990 ms a 7 ms. Ridurre il batch di embedding da 32 a 8 ha ridotto la memoria aggiuntiva
                dell&apos;ingest da 232 MiB a 70 MiB.
              </p>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Limiti e prossimi passi",
          content: (
            <ul>
              <li>Un golden set piccolo, scritto da me su documenti scritti da me, etichettato per documento e non per chunk.</li>
              <li>Il filtro di pertinenza non è mai stato valutato da solo: la modalità con autocorrezione lo unisce al ciclo di correzione.</li>
              <li>Il giudice è lo stesso modello del generatore, e non l&apos;ho confrontato con valutazioni umane.</li>
              <li>C&apos;è un solo provider LLM, quindi Groq è un single point of failure. I rate limit nel processo si azzerano al riavvio.</li>
              <li>
                Prossimi passi: etichette a livello di chunk, un set di domande scritto separatamente dal corpus, una configurazione con il solo filtro, un
                giudice di un&apos;altra famiglia di modelli e report per singola domanda salvati nel repository a ogni esecuzione.
              </li>
            </ul>
          ),
        },
      ]}
    />
  );
}
