import CaseStudy from "@/components/case-study/CaseStudy";
import Rounded from "@/components/case-study/Rounded";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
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
      glance={{
        problem:
          "I modelli di AI più bravi con il codice sono grandi, e quelli grandi vogliono macchine costose. Volevo capire fin dove arriva un modello piccolo, se deve conoscere una materia sola.",
        does: "Chiedi come si fa una cosa in FastAPI, uno strumento per costruire servizi web, e lui scrive una risposta breve con il codice. Lo ha imparato da 502 domande con le loro risposte.",
        result:
          "Su 81 di 108 domande che non aveva mai visto ha fatto meglio dello stesso modello senza lezioni. I voti li ha dati un programma, e nessuna persona ha valutato le risposte.",
        catch: "È lento, e può sbagliare con l'aria di chi è sicuro. Prendi la risposta come una bozza, per chi il codice lo sa leggere.",
      }}
      steps={[
        "Chiedi come fare qualcosa in FastAPI. Qui la domanda è come ricavare un numero intero da un indirizzo web.",
        "Un modello piccolo scrive la risposta parola per parola, su un normale processore, senza scheda grafica.",
        "La risposta arriva con il codice, e un pulsante lo copia.",
        "Sotto c'è scritto quanto è costata: 8,7 secondi per leggere 68 token, che sono pezzi di parole, e per scriverne 75, al ritmo di 10,4 al secondo.",
      ]}
      shows="Una registrazione della demo online, con il modello che risponde dal vivo. L'attesa scorre circa 1,7 volte più veloce di com'era. Questa risposta è giusta, ma è una sola: mostra come si usa l'assistente, non quante volte ha ragione."
      scene={<Rounded />}
      how={{
        plain: (
          <>
            <p>
              Non ho costruito un modello da zero. Ne ho preso uno piccolo che sapeva già scrivere codice e gli ho dato lezioni di FastAPI. È così che chi guida
              diventa tassista: guidare sa già, gli resta da imparare una città. Le lezioni sono durate circa 28 minuti, su una scheda grafica che Kaggle presta
              gratis. Per rispondere non ne serve nessuna.
            </p>
            <p>
              Prima di andare online, ogni nuova versione fa due esami. Nel primo deve battere il modello da cui è nata, altrimenti le lezioni non sono servite
              a niente. Nel secondo incontra la versione che è online adesso, e può prendere al massimo 0,02 in meno, su una scala da 0 a 1.
            </p>
            <p>
              Un normale processore costa poco e non ha fretta, quindi c&apos;è una coda. Una domanda troppo lunga viene respinta prima che faccia danni, e
              quando la coda è piena ti viene detto quando ripassare.
            </p>
          </>
        ),
        deep: (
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
                <strong>Training.</strong> LoRA di rango 16, alpha 32, su tutte le proiezioni di attention e MLP: 18,5 milioni di parametri addestrabili,
                l&apos;1,2% del modello. Tre epoche con loss calcolata solo sulla risposta (completion-only).
              </li>
              <li>
                <strong>Gate.</strong> Il Gate 1 gira su Kaggle e richiede che il modello con fine-tuning superi il proprio modello base di almeno 0,005. Il
                Gate 2 gira in CI, con il punteggio del modello in produzione ricalcolato sullo stesso runner. Una release può essere leggermente peggiore di
                quella che sostituisce: il gate ferma solo le regressioni più grandi.
              </li>
              <li>
                <strong>Serving.</strong> 2 vCPU e 4 GiB, con scaling a zero. L&apos;admission control conta i token prima di accettare una richiesta, quindi un
                prompt troppo lungo riceve un 400 e non provoca un crash, e quando la coda è piena la risposta è un 429 con Retry-After.
              </li>
              <li>
                <strong>Edge.</strong> Il Worker ammette solo le route di una allow-list, limita i body a 64 KiB, applica un rate limit per chiave, mette in
                cache le risposte per le chiavi verificate ed è l&apos;unico chiamante che l&apos;origin accetta.
              </li>
            </ul>
            <h3>Decisioni e compromessi</h3>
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
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              Ho tenuto 108 domande fuori dalle lezioni e le ho fatte a tutti e due i modelli, quello con le lezioni e quello da cui è partito. Su una scala da
              0 a 1 il primo ha preso in media 0,096 in più, e con così poche domande il guadagno vero può stare ovunque tra 0,051 e 0,141.
            </p>
            <p>
              I voti li dà un programma. Cerca le parole che devono esserci, controlla che il codice sia scritto correttamente e confronta la risposta con una
              risposta modello. Il codice non lo esegue, e non distingue un buon consiglio da uno che suona bene. In questo è in linea con gran parte di
              internet.
            </p>
            <p>
              L&apos;esame, poi, l&apos;ha preparato la scuola. Le domande nascono dallo stesso processo delle lezioni, in parte come bozze di agenti AI, quindi
              quelle di uno sconosciuto potrebbero essere più difficili.
            </p>
          </>
        ),
        deep: (
          <>
            <p>
              Le 502 coppie di training e i 108 esempi held-out coprono 41 argomenti, e 104 degli esempi held-out hanno codice nella risposta di riferimento. Le
              coppie sono in parte scritte a mano e in parte nate come bozze dalla documentazione di FastAPI; i file non registrano quali righe sono nate così.
              La sovrapposizione è stata controllata a livello lessicale, e il controllo ha eliminato quattro quasi-duplicati, ma il leakage semantico non è
              stato controllato.
            </p>
            <p>
              Ogni risposta riceve un punteggio per la quota di parole chiave richieste che contiene, per la quota dei suoi blocchi Python che superano il
              parsing e per ROUGE-L rispetto al riferimento, e il composito è la loro media. Premia le risposte che somigliano al riferimento.
            </p>
            <h3>Le misure</h3>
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
              La prima riga dice se il fine-tuning è servito, perché il modello base, il backend e gli esempi sono gli stessi. La seconda è il confronto su cui
              sono state giudicate le release in produzione, e mescola tre modifiche insieme (un modello base più forte, 151 righe di training in più e LoRA sui
              layer MLP), quindi il merito non si può attribuire a nessuna delle tre in particolare. La terza è un risultato negativo: aggiungere il retrieval a
              TinyLlama base non ha prodotto differenze misurabili.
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
              Entrambe le tabelle usano lo scorer con cui è stato valutato ciascun run. Lo scorer attuale accoppia i delimitatori dei blocchi di codice e legge
              il codice dentro gli elenchi numerati, e questo alza la validità del codice del modello base su queste risposte. Con i punteggi ricalcolati in
              questo modo, il modello con fine-tuning supera il suo modello base dello 0,096 indicato sopra (81 esempi migliori, 27 peggiori), il retrieval
              cambia il composito di -0,007, e il guadagno sulla validità del codice è di 0,077 con un intervallo da -0,019 a 0,173, quindi quel singolo
              guadagno, preso da solo, non è più netto.
            </p>
            <p>
              La quantizzazione non ha avuto alcun costo misurabile: il modello a 4 bit su llama.cpp ha ottenuto 0,005 in meno del modello fp16, con un
              intervallo da -0,046 a +0,035, anche se i due hanno girato su hardware diverso. Gli intervalli coprono solo il campionamento dei 108 esempi; il
              run di training è stato uno solo, quindi la variabilità tra seed non è nota.
            </p>
            <h3>Dove sbaglia</h3>
            <p>
              In produzione ha descritto un header come un query parameter e ha complicato troppo una risposta 201. Le release precedenti inventavano parametri
              che non esistono, e alcune risposte usano ancora l&apos;evento startup, ormai deprecato. Gli argomenti più deboli sono logging, deploy e rate
              limiting; i guadagni maggiori rispetto alla release precedente sono stati su sicurezza e websocket.
            </p>
          </>
        ),
      }}
      limits={
        <ul>
          <li>Le risposte sbagliate ma sicure di sé restano comuni in un modello così piccolo. Il README dice di controllarle, e lo dico anch&apos;io.</li>
          <li>Se la prende comoda. Oltre alla risposta del film ne ho cronometrate altre due sul servizio online: 14 e 26 secondi.</li>
          <li>
            È stato addestrato una volta sola. Nell&apos;addestramento c&apos;è anche un po&apos; di fortuna, e non ho misurato quanta parte del guadagno sia
            quella.
          </li>
          <li>I server di riserva sono pronti nella configurazione, ma non sono mai stati messi online. Per ora, quando è giù, è giù.</li>
          <li>
            Prossimi passi: valutare a mano un campione di risposte, eseguirne il codice e rifare le lezioni una seconda volta, per vedere se il guadagno resta.
          </li>
        </ul>
      }
    />
  );
}
