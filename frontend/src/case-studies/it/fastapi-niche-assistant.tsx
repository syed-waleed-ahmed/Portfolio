import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Screenshot } from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, MODEL_CARD.md, docs/architecture
// (DECISIONS.md, REQUEST_LIFECYCLE.md, MODEL_PIPELINE.md), evaluation.py,
// eval/baseline.json at three commits, and the Gate 1 per-item reports of
// training run 43622001406, from which the paired bootstrap intervals are
// computed.
const project = projectBySlug("fastapi-niche-assistant")!;

const pipeline: DiagramSpec = {
  width: 920,
  height: 400,
  nodes: [
    { id: "data", label: "502 coppie Q&A", note: "train; 108 held-out", x: 110, y: 60, kind: "store" },
    { id: "train", label: "Fine-tuning LoRA", note: "Kaggle T4, fp16", x: 340, y: 60 },
    { id: "gate1", label: "Gate 1", note: "batte il modello base", x: 570, y: 60 },
    { id: "gguf", label: "Merge e quantizzazione", note: "GGUF Q4_K_M, 1 GB", x: 800, y: 60, width: 190 },
    { id: "hub", label: "Hugging Face Hub", note: "tag fisso, copia su GitHub", x: 800, y: 190, width: 200, kind: "external" },
    { id: "gate2", label: "Gate 2", note: "entro 0,02 dall'attuale", x: 500, y: 190 },
    { id: "client", label: "Client", note: "API compatibile OpenAI", x: 110, y: 330, kind: "actor" },
    { id: "edge", label: "Cloudflare Worker", note: "limiti, cache, failover", x: 360, y: 330, width: 190 },
    { id: "origin", label: "Origin Cloud Run", note: "FastAPI + llama.cpp, CPU", x: 680, y: 330, width: 200 },
  ],
  edges: [
    { from: "data", to: "train" },
    { from: "train", to: "gate1" },
    { from: "gate1", to: "gguf" },
    { from: "gguf", to: "hub" },
    { from: "hub", to: "gate2", label: "candidato", labelOffset: [0, -10] },
    { from: "gate2", to: "origin", label: "PR rilascio", labelOffset: [44, 4] },
    { from: "client", to: "edge", both: true },
    { from: "edge", to: "origin", label: "secret origin", both: true },
    { from: "origin", to: "hub", label: "pesi all'avvio", dashed: true, labelOffset: [56, 12] },
  ],
};

const COMPARISONS = [
  {
    what: "Qwen con fine-tuning vs Qwen base senza fine-tuning",
    backend: "transformers fp16",
    a: "0,672",
    b: "0,558",
    delta: "+0,114",
    ci: "da 0,069 a 0,160",
    items: "84 migliori, 24 peggiori",
  },
  {
    what: "Qwen con fine-tuning vs TinyLlama con fine-tuning",
    backend: "llama.cpp, CI",
    a: "0,666",
    b: "0,546",
    delta: "+0,120",
    ci: "da 0,080 a 0,160",
    items: "80 migliori, 28 peggiori",
  },
  { what: "TinyLlama base con retrieval vs senza", backend: "portatile", a: "0,400", b: "0,410", delta: "-0,010", ci: "da -0,056 a +0,036", items: "" },
];

const COMPONENTS = [
  { metric: "Recall delle parole chiave", ft: "0,711", base: "0,622", ci: "+0,090 (da 0,022 a 0,161)" },
  { metric: "Codice che supera il parsing", ft: "0,856", base: "0,721", ci: "+0,135 (da 0,039 a 0,231)" },
  { metric: "ROUGE-L", ft: "0,455", base: "0,345", ci: "+0,110 (da 0,091 a 0,129)" },
];

export default function FastApiNicheAssistantCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Unico autore della pipeline di training, della valutazione e del servizio, e curatore dei dati di training."
      glance={[
        {
          label: "Effetto del fine-tuning",
          value:
            "+0,096 su un punteggio composito rispetto al modello base senza fine-tuning, intervallo al 95% da 0,051 a 0,141, meglio su 81 dei 108 esempi held-out; +0,114 con lo scorer del run di training.",
        },
        {
          label: "Che cos'è il punteggio",
          value:
            "Un composito lessicale: parole chiave richieste presenti, blocchi Python che superano il parsing e ROUGE-L rispetto a un riferimento. Nessuna persona ha valutato le risposte.",
        },
        {
          label: "Serving",
          value: "Un modello Q4_K_M da 1 GB su CPU in Cloud Run, a circa 7,6 token al secondo; due risposte in produzione hanno richiesto 14 e 26 secondi.",
        },
        {
          label: "Gestione dei rilasci",
          value:
            "Due gate di valutazione, un modello con versione fissata e checksum, alert Prometheus e rollback con il revert della pull request di rilascio.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problema",
          content: (
            <>
              <p>
                Un modello piccolo, con un fine-tuning sulla documentazione di un solo framework, può rispondere in modo utile alle domande su quel framework? E
                può funzionare come un servizio vero sui piani gratuiti, senza GPU? Ho scelto FastAPI, un modello per il codice da 1,5 miliardi di parametri e
                un deploy solo su CPU. Ogni risposta è pensata come una bozza per uno sviluppatore che sa leggere Python.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Dai dati all'endpoint in produzione",
          content: (
            <>
              <Figure caption="Training e rilascio (in alto) e serving (in basso). Un modello arriva in produzione solo superando entrambi i gate e passando per una pull request di rilascio.">
                <Diagram
                  spec={pipeline}
                  title="Pipeline di FastAPI Niche Assistant"
                  description="502 coppie di domande e risposte servono per un fine-tuning LoRA su una T4 di Kaggle. Il Gate 1 richiede che il risultato superi il suo modello base; il modello viene poi unito, quantizzato in un GGUF Q4_K_M da 1 GB e caricato sull'Hugging Face Hub, con versione fissata e checksum. Il Gate 2 richiede che il candidato ottenga un punteggio entro 0,02 da quello del modello in produzione, e una pull request di rilascio ne fa il deploy. In fase di serving un client chiama un'API compatibile con OpenAI attraverso un Cloudflare Worker che si occupa di rate limit, cache e failover, e il Worker chiama un origin su Cloud Run che esegue FastAPI e llama.cpp su CPU, scarica i pesi all'avvio da una copia in una release GitHub, o dall'Hub se quella copia non funziona, e in entrambi i casi ne verifica lo SHA-256."
                />
              </Figure>
              <ul>
                <li>
                  <strong>Training.</strong> LoRA di rango 16, alpha 32, su tutte le proiezioni di attention e MLP di Qwen2.5-Coder-1.5B-Instruct: 18,5 milioni
                  di parametri addestrabili, l&apos;1,2% del modello. Tre epoche con loss calcolata solo sulla risposta (completion-only) su una T4 gratuita di
                  Kaggle, circa 28 minuti. Un solo run, un solo seed.
                </li>
                <li>
                  <strong>Serving.</strong> Il modello unito viene quantizzato in Q4_K_M e servito da llama.cpp dietro FastAPI su Cloud Run (2 vCPU, 4 GiB, con
                  scaling a zero). L&apos;admission control conta i token prima di accettare una richiesta, quindi un prompt troppo lungo riceve un 400 e non
                  provoca un crash, e quando la coda è piena la risposta è un 429 con Retry-After.
                </li>
                <li>
                  <strong>Edge.</strong> Un Cloudflare Worker ammette solo le route di una allow-list, limita i body a 64 KiB, applica un rate limit per chiave,
                  mette in cache le risposte per le chiavi verificate ed è l&apos;unico chiamante che l&apos;origin accetta.
                </li>
              </ul>
              <Figure caption="L'interfaccia web, servita dallo stesso Worker, con la versione del modello con fine-tuning indicata come pronta.">
                <Screenshot
                  image="fastapi-assistant"
                  alt="L'interfaccia web dell'assistente: un invito a chiedere qualsiasi cosa su FastAPI, la versione del modello con fine-tuning indicata come pronta, una nota secondo cui la demo pubblica non richiede una chiave, tre domande di esempio e, accanto, il pannello delle impostazioni."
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
                <strong>CPU e un modello a 4 bit invece di una GPU.</strong> Così il servizio non costa nulla da tenere attivo ma è lento a rispondere. Circa
                7,6 token al secondo sono accettabili per un assistente sulla documentazione, ma non per una chat.
              </li>
              <li>
                <strong>Pesi scaricati all&apos;avvio.</strong> Il modello pesa 1 GB e il container registry gratuito ha spazio per 0,5 GB, quindi i pesi non
                sono nell&apos;immagine. Il servizio prova prima una copia in una release GitHub, perché l&apos;Hub limita i download per indirizzo IP e quelli
                di Cloud Run sono condivisi, e poi l&apos;Hub stesso, a un tag fisso. I pesi con un checksum che non corrisponde vengono rifiutati.
              </li>
              <li>
                <strong>Il limite di istanze è il limite di spesa.</strong> Con una sola istanza al massimo, la spesa ha un tetto. Un avviso di budget
                manderebbe solo un messaggio.
              </li>
              <li>
                <strong>HTTP/2 verso l&apos;origin.</strong> Con HTTP/1.1 un client che rinunciava lasciava in esecuzione la sua generazione e bloccava la
                richiesta successiva per un minuto; con HTTP/2 la disconnessione arriva all&apos;app, e la richiesta dietro a una abbandonata ha ricevuto
                risposta in 1,3 s invece di 59,8 s.
              </li>
              <li>
                <strong>Un rate limiting che degrada invece di andare in fail-open.</strong> Se il limiter condiviso non è raggiungibile, il Worker ripiega su
                limiti per istanza, quindi le richieste restano limitate.
              </li>
            </ul>
          ),
        },
        {
          id: "evaluation",
          title: "Valutazione",
          content: (
            <>
              <h3>I dati e la metrica</h3>
              <p>
                Ci sono 502 coppie di training e 108 esempi di valutazione held-out, distribuiti su 41 argomenti; 104 di questi esempi hanno codice nella
                risposta di riferimento. Le coppie sono in parte scritte a mano e in parte generate in bozza da agenti AI a partire dalla documentazione di
                FastAPI, e il set di valutazione viene dallo stesso processo; i file non registrano quali righe sono nate come bozze degli agenti. La
                sovrapposizione è stata controllata a livello lessicale, e il controllo ha eliminato quattro quasi-duplicati, ma il leakage semantico non è
                stato controllato.
              </p>
              <p>
                Ogni risposta riceve un punteggio per la quota di parole chiave richieste che contiene, per la quota dei suoi blocchi Python che superano il
                parsing e per ROUGE-L rispetto al riferimento, e il composito è la loro media. Premia le risposte che somigliano al riferimento. Non esegue il
                codice e non giudica se il consiglio è giusto.
              </p>

              <h3>Risultati</h3>
              <DataTable caption="Punteggio composito sui 108 esempi held-out, con intervalli da bootstrap appaiato (10.000 ricampionamenti)">
                <thead>
                  <tr>
                    <th scope="col">Confronto</th>
                    <th scope="col">Backend</th>
                    <th scope="col" className="num">
                      Primo
                    </th>
                    <th scope="col" className="num">
                      Secondo
                    </th>
                    <th scope="col" className="num">
                      Differenza (IC 95%)
                    </th>
                    <th scope="col">Esempi</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISONS.map((row) => (
                    <tr key={row.what}>
                      <th scope="row">{row.what}</th>
                      <td>{row.backend}</td>
                      <td className="num">{row.a}</td>
                      <td className="num">{row.b}</td>
                      <td className="num">
                        {row.delta} ({row.ci})
                      </td>
                      <td>{row.items}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <p>
                La prima riga dice se il fine-tuning è servito, perché il modello base, il backend e gli esempi sono gli stessi. La seconda è il confronto su
                cui sono state giudicate le release in produzione, e mescola tre modifiche insieme (un modello base più forte, 151 righe di training in più e
                LoRA sui layer MLP), quindi il merito non si può attribuire a nessuna delle tre in particolare. La terza è un risultato negativo: aggiungere il
                retrieval a TinyLlama base non ha prodotto differenze misurabili.
              </p>
              <DataTable caption="Il modello con fine-tuning e il suo modello base, per componente (transformers fp16)">
                <thead>
                  <tr>
                    <th scope="col">Componente</th>
                    <th scope="col" className="num">
                      Fine-tuning
                    </th>
                    <th scope="col" className="num">
                      Base
                    </th>
                    <th scope="col" className="num">
                      Differenza (IC 95%)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPONENTS.map((row) => (
                    <tr key={row.metric}>
                      <th scope="row">{row.metric}</th>
                      <td className="num">{row.ft}</td>
                      <td className="num">{row.base}</td>
                      <td className="num">{row.ci}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <p>
                Entrambe le tabelle usano lo scorer con cui è stato valutato ciascun run. Lo scorer attuale accoppia i delimitatori dei blocchi di codice e
                legge il codice dentro gli elenchi numerati, e questo alza la validità del codice del modello base su queste risposte. Con i punteggi
                ricalcolati in questo modo, il modello con fine-tuning supera il suo modello base di 0,096 (da 0,051 a 0,141; 81 esempi migliori, 27 peggiori),
                il retrieval cambia il composito di -0,007, e il guadagno sulla validità del codice è di 0,077 con un intervallo da -0,019 a 0,173, quindi quel
                singolo guadagno, preso da solo, non è più netto.
              </p>
              <p>
                La quantizzazione non ha avuto alcun costo misurabile: il modello a 4 bit su llama.cpp ha ottenuto 0,005 in meno del modello fp16, con un
                intervallo da -0,046 a +0,035, anche se i due hanno girato su hardware diverso. Gli intervalli coprono solo il campionamento dei 108 esempi; il
                run di training è stato uno solo, quindi la variabilità tra seed non è nota.
              </p>

              <h3>Come funzionano davvero i gate</h3>
              <p>
                Il Gate 1 gira su Kaggle e richiede che il modello con fine-tuning superi il proprio modello base di almeno 0,005. Il Gate 2 gira in CI e lascia
                passare un candidato se il suo punteggio non è inferiore di oltre 0,02 a quello del modello in produzione, ricalcolato sullo stesso runner. Una
                release può quindi essere leggermente peggiore di quella che sostituisce. Il gate ferma solo le regressioni superiori a 0,02.
              </p>

              <h3>Dove sbaglia</h3>
              <p>
                In produzione ha descritto un header come un query parameter e ha complicato troppo una risposta 201. Le release precedenti inventavano
                parametri che non esistono, e alcune risposte usano ancora l&apos;evento startup, ormai deprecato. Gli argomenti più deboli sono logging, deploy
                e rate limiting; i guadagni maggiori rispetto alla release precedente sono stati su sicurezza e websocket.
              </p>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Limiti e prossimi passi",
          content: (
            <ul>
              <li>Le risposte sbagliate ma sicure di sé restano comuni in un modello di queste dimensioni, e il README dice di controllarle.</li>
              <li>Una metrica lessicale, un set di valutazione nato dallo stesso processo di stesura dei dati di training e nessuna valutazione umana.</li>
              <li>Un solo run di training con un solo seed.</li>
              <li>Gli origin di failover sono configurati, ma non ne è mai stato fatto il deploy.</li>
              <li>
                Prossimi passi: valutare a mano un campione di risposte, eseguire il codice contenuto nelle risposte e verificare se il guadagno regge con un
                secondo seed.
              </li>
            </ul>
          ),
        },
      ]}
    />
  );
}
