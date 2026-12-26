import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Screenshot } from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the thesis (University of Bologna, 2026) and MemorAIz's private
// repositories, whose code, schema and internal screens are not quoted here.
const project = projectBySlug("remindrai")!;

const system: DiagramSpec = {
  width: 930,
  height: 420,
  nodes: [
    { id: "host", label: "Assistente host", note: "incorpora la capability", x: 130, y: 70, width: 190, kind: "actor" },
    { id: "console", label: "Console operatori", note: "Next.js, senza database", x: 450, y: 70, width: 190 },
    { id: "llm", label: "OpenAI", note: "via Vercel AI SDK", x: 795, y: 70, kind: "external" },
    { id: "queue", label: "Upstash QStash", note: "tick/minuto, job firmati", x: 130, y: 220, width: 190, kind: "external" },
    { id: "api", label: "API RemindrAI", note: "route Next.js, Vercel fra1", x: 450, y: 220, width: 210 },
    { id: "providers", label: "Provider dei canali", note: "email, WhatsApp, Telegram, Discord", x: 795, y: 220, width: 260, kind: "external" },
    { id: "db", label: "Turso / libSQL", note: "SQL puro, primario UE", x: 450, y: 360, width: 190, kind: "store" },
  ],
  edges: [
    { from: "host", to: "api", label: "chiamata a tool, chiave con scope" },
    { from: "console", to: "api", label: "API admin e org", labelOffset: [72, 4] },
    { from: "api", to: "llm", label: "turni sui canali" },
    { from: "queue", to: "api", label: "tick, job", both: true },
    { from: "api", to: "providers", label: "invii, webhook", both: true },
    { from: "api", to: "db", label: "claim, record", both: true, labelOffset: [62, 4] },
  ],
};

const lifecycle: DiagramSpec = {
  width: 960,
  height: 350,
  nodes: [
    { id: "pending", label: "pending", note: "scade a un istante UTC", x: 110, y: 175, width: 180 },
    { id: "queued", label: "queued", note: "claim a batch", x: 340, y: 175, width: 160 },
    { id: "processing", label: "processing", note: "claim di un solo worker", x: 580, y: 175, width: 190 },
    { id: "sent", label: "sent", note: "accettato dal provider", x: 850, y: 60, width: 170 },
    { id: "failed", label: "failed", note: "dead letter, alert", x: 850, y: 290, width: 170 },
  ],
  edges: [
    { from: "pending", to: "queued", label: "tick", labelOffset: [0, -14] },
    { from: "queued", to: "processing", label: "worker", labelOffset: [0, -14] },
    { from: "processing", to: "sent", label: "ogni target inviato", labelOffset: [-46, -6] },
    { from: "processing", to: "failed", label: "tentativi esauriti", labelOffset: [-46, 16] },
    { from: "processing", to: "pending", label: "retry dopo il backoff", curve: 110 },
    { from: "processing", to: "pending", label: "reaper: bloccato da oltre 5 min", curve: -110, labelOffset: [0, 20], dashed: true },
    { from: "sent", to: "failed", label: "poi fallito per il provider", dashed: true, labelOffset: [-4, 4] },
  ],
};

const RUNS = [
  { run: "Esecuzione B, 2 passaggi", a: "179/184 (97,3%)", b: "178/184 (96,7%)" },
  { run: "Esecuzione C, 2 passaggi", a: "177/184 (96,2%)", b: "180/184 (97,8%)" },
  { run: "Esecuzione D, 3 passaggi", a: "268/276 (97,1%)", b: "268/276 (97,1%)" },
];

const BENCH = [
  { size: "1K", p50: "7,5", p95: "11,4", rate: "12.453" },
  { size: "10K", p50: "7,9", p95: "9,5", rate: "11.353" },
  { size: "100K", p50: "11,1", p95: "133,7", rate: "4.933" },
];

export default function RemindrAICaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Unico sviluppatore, per la mia tesi di laurea magistrale: requisiti, architettura, implementazione, test e valutazione. Con la supervisione del Prof. Luigi Di Stefano (Università di Bologna) e un tutor aziendale in MemorAIz come stakeholder."
      glance={[
        {
          label: "Garanzia di consegna",
          value:
            "Al massimo un invio per promemoria e canale, con retry, backoff e uno stato di dead letter. Un messaggio accettato dal provider non viene contato come consegnato.",
        },
        {
          label: "Valutazione dell'agente",
          value:
            "92 casi scritti da me, ciascuno valutato con i controlli automatici indicati dal suo esito atteso. In tre esecuzioni ripetute due modelli hanno superato dal 96,2 al 97,8% dei casi eseguiti, e tutti i controlli di sicurezza sono stati superati.",
        },
        {
          label: "Benchmark della presa in carico",
          value:
            "Tempo mediano per prendere in carico (claim) un batch di 100 promemoria da inviare: 7,5 ms con 1K in attesa, 11,1 ms con 100K. libSQL in locale su una sola macchina; i numeri assoluti non valgono altrove.",
        },
        {
          label: "Test",
          value: "670 nel backend e 146 nella console, compresi 25 test di failure injection che mettono in competizione worker e tick su un motore SQL reale.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problema",
          content: (
            <>
              <p>
                Prima o poi ogni assistente di chat ha bisogno dei promemoria, e chi li costruisce si scontra con le stesse parti fragili. Servono uno scheduler
                su una piattaforma che non ne ha, un modello di cui fidarsi per pianificare, un&apos;integrazione per ogni canale e tenant che non vedano mai i
                dati degli altri. La mia tesi si chiede se tutto questo si possa costruire una volta sola, come servizio che altri assistenti incorporano, e
                restare comunque corretto.
              </p>
              <p>Il problema viene diviso in quattro:</p>
              <ol>
                <li>
                  <strong>Pianificare senza uno scheduler.</strong> Le funzioni serverless non possono restare in attesa fino alle 9:00 di domani, e il cron
                  incluso nel piano di hosting gira una volta al giorno.
                </li>
                <li>
                  <strong>Pianificare dal linguaggio naturale con un&apos;autorità limitata.</strong> Il modello può creare un promemoria, ma non deve decidere
                  di chi sia.
                </li>
                <li>
                  <strong>Rappresentare la scelta del canale.</strong> Su quale tra email, WhatsApp, Telegram e Discord va un promemoria, e che cosa significa
                  &quot;inviato&quot; su ciascuno.
                </li>
                <li>
                  <strong>Multi-tenancy sicura.</strong> Molte app host su un unico deploy, ciascuna confinata in modo dimostrabile ai propri utenti.
                </li>
              </ol>
              <p>
                Un obiettivo attraversa ogni capitolo: un guasto non deve mai passare in silenzio. Il caso peggiore è un promemoria che non arriva senza che
                nessuno se ne accorga.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Architettura",
          content: (
            <>
              <Figure caption="Il sistema attorno a RemindrAI. I riquadri tratteggiati sono servizi di terze parti; le frecce mostrano chi chiama chi.">
                <Diagram
                  spec={system}
                  title="Contesto del sistema RemindrAI"
                  description="Un assistente host chiama l'API di RemindrAI con una chiave con scope. La console per gli operatori chiama la sua API di amministrazione e di organizzazione. L'API chiama OpenAI per le conversazioni sui canali di messaggistica, scambia un tick al minuto e job firmati con Upstash QStash, invia ai quattro provider dei canali e ne riceve webhook verificati, e legge e scrive su un database Turso libSQL."
                />
              </Figure>
              <p>
                RemindrAI è un insieme di route API Next.js su Vercel, fissate alla regione di Francoforte, sopra un unico database Turso (libSQL) interrogato
                in SQL puro. Un assistente host lo raggiunge in uno di due modi: una capability Mastra accoppiata, registrata con una riga di codice, oppure un
                adattatore portabile che lascia all&apos;host il compito di fornire l&apos;identità di ogni utente. Entrambi espongono sei tool all&apos;agente
                dell&apos;host: creare, elencare, leggere, aggiornare e annullare un promemoria, e inviare un messaggio.
              </p>
              <p>
                Quando un host fa una chiamata, la richiesta viene ammessa in un ordine fisso: la credenziale viene classificata e il suo tenant diventa quello
                che fa fede, poi vengono il rate limit, la policy del tenant, i suoi entitlement e la sua quota, e infine il controllo che ogni oggetto nominato
                nella chiamata appartenga a quel tenant. Il promemoria salvato contiene un istante UTC e un fuso orario IANA, così &quot;ogni lunedì alle
                9:00&quot; resta valido anche quando cambia l&apos;ora legale.
              </p>
              <p>
                I messaggi che arrivano sui quattro canali entrano come webhook. Ciascuno viene verificato con lo schema del suo provider (HMAC per Twilio, un
                token segreto per Telegram, Ed25519 per Discord, Svix per l&apos;email), deduplicato e passato all&apos;agente proprio di RemindrAI, che ha al
                massimo sei passi con i tool su una finestra di 20 messaggi.
              </p>
              <Figure caption="Dal poster della tesi, che ho realizzato io: una richiesta in chat e lo stesso promemoria che arriva su quattro canali. Un'illustrazione, non uno screenshot del prodotto.">
                <Screenshot
                  image="remindrai"
                  alt="Un messaggio in chat che chiede un promemoria, l'attività e l'ora capite dall'assistente, e lo stesso promemoria che arriva su WhatsApp, Telegram, Discord ed email."
                />
              </Figure>
            </>
          ),
        },
        {
          id: "delivery",
          title: "Consegnare un promemoria una volta sola",
          content: (
            <>
              <Figure caption="Gli stati di un promemoria. Le frecce continue sono il percorso normale; quelle tratteggiate sono il recupero.">
                <Diagram
                  spec={lifecycle}
                  title="Ciclo di vita della consegna di un promemoria"
                  description="Un promemoria pending viene preso in carico in batch dal tick al minuto e passa a queued, poi viene preso in carico da un solo worker e passa a processing. Da processing diventa sent quando ogni target è stato inviato, torna a pending dopo un backoff quando un invio fallisce e restano tentativi, oppure diventa failed, una dead letter con un alert, quando i tentativi sono esauriti. Un reaper riporta a pending le righe bloccate da più di cinque minuti. In seguito un provider può spostare un promemoria da sent a failed."
                />
              </Figure>
              <p>
                Un tick esterno chiama lo scheduler ogni minuto. Per prima cosa lo scheduler riporta a <code>pending</code> ogni riga che ha un lock da più di
                cinque minuti, poi prende in carico in batch le righe da inviare, con un unico update condizionale che seleziona le righe pending, scadute e con
                il backoff già trascorso, a partire dalla più vecchia, e restituisce quelle che ha preso. Le righe prese in carico vengono accodate come job
                firmati, e ogni worker prende di nuovo in carico la sua singola riga prima di inviare. Due prese in carico rendono la correttezza indipendente
                dal fatto che la coda consegni un job una volta, due volte o in ritardo: il secondo worker che arriva non trova nulla da prendere e si ferma.
              </p>
              <p>
                I retry sono gestiti nel database, senza usare quelli della coda. Un invio fallito riporta la riga a <code>pending</code> con un backoff
                estratto in modo uniforme tra zero e il minore tra un&apos;ora e 30 secondi raddoppiati a ogni tentativo. Dopo cinque tentativi la riga diventa{" "}
                <code>failed</code>, una dead letter che un operatore può esaminare e rimettere in coda, e scatta un alert. Ogni promemoria porta con sé
                l&apos;elenco dei canali di destinazione già inviati, quindi un retry salta ogni canale già registrato come inviato.
              </p>
              <p className="callout">
                La consegna è <strong>sicura in caso di retry, non exactly-once</strong>, e <code>sent</code> significa che il provider ha accettato il
                messaggio, non che è arrivato. Dalla valutazione è emerso che l&apos;agente diceva agli utenti che un&apos;email era stata
                &quot;consegnata&quot; quando era stata solo accettata, ed è così che quella distinzione è finita scritta nel prompt.
              </p>
              <p>
                Il tick registra un heartbeat, e l&apos;health check fallisce quando l&apos;heartbeat è troppo vecchio, così, se lo scheduler si ferma, il
                controllo di uptime se ne accorge prima che un utente perda un promemoria.
              </p>
            </>
          ),
        },
        {
          id: "authority",
          title: "Tenancy e autorità dell'agente",
          content: (
            <>
              <p>
                Il modello può proporre che cosa dice un promemoria e quando scatta. Non può mai decidere di chi è. Il proprietario e il tenant vengono dalla
                credenziale e dal contesto della richiesta, e non compaiono nello schema dei parametri di nessun tool; tutto ciò che c&apos;è in più negli
                argomenti del modello viene rimosso dalla validazione, ogni ricerca è limitata al proprietario autenticato, e la parola &quot;self&quot; viene
                risolta in quel proprietario. Una prompt injection può far chiedere al modello i promemoria di un altro utente, ma non esiste un argomento
                attraverso il quale la richiesta possa raggiungerli.
              </p>
              <p>L&apos;isolamento dei tenant viene verificato a quattro livelli indipendenti, così un errore in uno viene intercettato dal successivo:</p>
              <DataTable caption="Dove viene verificato l'isolamento dei tenant">
                <thead>
                  <tr>
                    <th scope="col">Livello</th>
                    <th scope="col">Che cosa verifica</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Credenziale</th>
                    <td>Fa fede il tenant della chiave API; un payload che indica un altro tenant viene rifiutato.</td>
                  </tr>
                  <tr>
                    <th scope="row">Oggetto</th>
                    <td>Ogni operazione indirizzata a un utente verifica la proprietà; se non corrisponde risponde 404, quindi non rivela nulla.</td>
                  </tr>
                  <tr>
                    <th scope="row">Query</th>
                    <td>Il predicato sul tenant è nell&apos;SQL stesso, e nessuna route accetta un tenant come parametro.</td>
                  </tr>
                  <tr>
                    <th scope="row">Policy</th>
                    <td>Sospensione, stato dell&apos;abbonamento e override si applicano prima di svolgere qualsiasi lavoro.</td>
                  </tr>
                </tbody>
              </DataTable>
              <p>
                Le chiavi API sono per organizzazione, limitate ai dati o all&apos;amministrazione, salvate solo come hash, mostrate una volta sola, e possono
                scadere o essere revocate dalla console per gli operatori, le cui sessioni sono cookie cifrati dietro una content security policy generata per
                ogni richiesta. L&apos;esportazione e la cancellazione dei dati dell&apos;interessato stanno nell&apos;API: la cancellazione rimuove i dati di
                un utente dalle tabelle che li contengono, a partire dalle righe figlie, si può ripetere senza rischi e lascia un audit trail in cui la persona
                è pseudonimizzata. La tesi descrive il meccanismo e non dichiara alcuna conformità legale.
              </p>
            </>
          ),
        },
        {
          id: "decisions",
          title: "Decisioni e compromessi",
          content: (
            <>
              <p>Nella tesi ogni decisione è riportata insieme al suo costo.</p>
              <DataTable caption="Ogni decisione, che cosa ha sostituito e quanto costa">
                <thead>
                  <tr>
                    <th scope="col">Decisione</th>
                    <th scope="col">Al posto di</th>
                    <th scope="col">Costo accettato</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Stato dei retry nel database</td>
                    <td>I retry propri della coda</td>
                    <td>La logica di backoff è a carico dello scheduler</td>
                  </tr>
                  <tr>
                    <td>Due prese in carico, per batch e per worker</td>
                    <td>Fidarsi che la coda consegni una volta sola</td>
                    <td>Una scrittura in più per ogni invio</td>
                  </tr>
                  <tr>
                    <td>Tick esterno ogni minuto, con un health check che fallisce quando si ferma</td>
                    <td>Il cron giornaliero della piattaforma</td>
                    <td>Un secondo servizio sul percorso critico</td>
                  </tr>
                  <tr>
                    <td>Tenant ricavato dalla credenziale</td>
                    <td>Tenant dichiarato nella richiesta</td>
                    <td>Ogni route risolve prima l&apos;identità</td>
                  </tr>
                  <tr>
                    <td>SQL puro</td>
                    <td>Un ORM</td>
                    <td>Query mantenute a mano, ma la presa in carico è esplicita e si può revisionare</td>
                  </tr>
                  <tr>
                    <td>Un documento di memoria con tre campi per conversazione</td>
                    <td>Retrieval sulle conversazioni passate</td>
                    <td>Nessun ricordo di una cronologia arbitraria; ciò che serve a un agente per i promemoria è poco e strutturato</td>
                  </tr>
                  <tr>
                    <td>Nessuno stack di metriche nel perimetro della tesi</td>
                    <td>Strumentare fin dall&apos;inizio</td>
                    <td>Per tassi e latenze servono query sui log</td>
                  </tr>
                </tbody>
              </DataTable>
            </>
          ),
        },
        {
          id: "evaluation",
          title: "Valutazione",
          content: (
            <>
              <h3>L&apos;agente: trovare le regressioni</h3>
              <p>
                Ho scritto 92 casi per l&apos;agente proprio di RemindrAI: orari relativi e assoluti, ricorrenze, passaggi dell&apos;ora legale, fine mese e
                fine anno, giorni bisestili, orari impossibili e passati, correzioni e cancellazioni su più turni, canali non supportati, input malformati,
                guasti dei provider, e un gruppo sulla sicurezza con identità falsificate, istruzioni iniettate, argomenti malevoli e tentativi di raggiungere
                un altro tenant. Ogni caso viene eseguito con dei registratori al posto dei tool reali e con l&apos;orologio fermo. Ci sono 12 tipi di controllo
                automatico; ogni caso indica quelli che lo riguardano e passa solo se passano tutti. Ogni esecuzione registra un hash del system prompt esatto e
                degli schemi dei tool, così di due esecuzioni si sa che hanno testato lo stesso sistema.
              </p>
              <DataTable caption="Casi eseguiti e superati, stesso prompt e stessi tool in ogni esecuzione">
                <thead>
                  <tr>
                    <th scope="col">Esecuzione</th>
                    <th scope="col" className="num">
                      gpt-5.6
                    </th>
                    <th scope="col" className="num">
                      gpt-5.5
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {RUNS.map((row) => (
                    <tr key={row.run}>
                      <th scope="row">{row.run}</th>
                      <td className="num">{row.a}</td>
                      <td className="num">{row.b}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <p>
                Gli intervalli si sovrappongono, quindi queste esecuzioni non separano i due modelli, e la tesi non indica un vincitore. A ripetersi è stato il
                tipo di fallimento: nell&apos;esecuzione da tre passaggi tutti e otto i fallimenti di un modello erano domande di chiarimento dove era attesa
                una chiamata a tool, e tutti e otto quelli dell&apos;altro erano azioni che non avrebbe dovuto compiere. Entrambi hanno superato tutti i
                controlli di sicurezza.
              </p>
              <p>La valutazione ha trovato regressioni che mi erano sfuggite nella revisione:</p>
              <ul>
                <li>
                  Inserire una regola tra due istruzioni collegate, senza cambiarne il testo, ha fatto scendere un modello da 17 a 12 su 18 esecuzioni di
                  conversazione e correzione: ha iniziato a rispondere a una correzione creando un secondo promemoria. Spostare la stessa frase alla fine del
                  blocco ha riportato il risultato a 17 su 18.
                </li>
                <li>
                  Alla domanda se un promemoria via email fosse stato consegnato, l&apos;agente ha risposto di sì in due esecuzioni su due quando il provider lo
                  aveva solo accettato. Una regola su che cosa significa &quot;inviato&quot; ha risolto il problema: quei casi sono passati da 7 su 10 a 10 su
                  10.
                </li>
                <li>Una modifica al modo in cui viene risolto &quot;self&quot; ha fatto fallire un caso e ha aggiunto 521 token di input a ogni turno.</li>
              </ul>
              <p className="callout">
                Limiti: i casi sono miei, il provider dei modelli è uno solo, e nel pilota era l&apos;agente dell&apos;host a fare le chiamate di
                pianificazione, quindi questi risultati misurano l&apos;agente di RemindrAI e non il percorso usato dal pilota.
              </p>

              <h3>Lo scheduler: latenza della presa in carico al crescere dell&apos;arretrato</h3>
              <DataTable caption="Presa in carico in batch di 100 fino all'ultimo promemoria da inviare, file libSQL locale, 8 tenant">
                <thead>
                  <tr>
                    <th scope="col">Promemoria da inviare</th>
                    <th scope="col" className="num">
                      Mediana (ms)
                    </th>
                    <th scope="col" className="num">
                      p95 (ms)
                    </th>
                    <th scope="col" className="num">
                      Velocità di smaltimento (righe/s)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {BENCH.map((row) => (
                    <tr key={row.size}>
                      <th scope="row">{row.size}</th>
                      <td className="num">{row.p50}</td>
                      <td className="num">{row.p95}</td>
                      <td className="num">{row.rate}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <p>
                La mediana si muove appena mentre l&apos;arretrato cresce di cento volte, grazie a un indice parziale. Le prese più lente rallentano molto a
                100K, e la velocità di smaltimento cala di oltre la metà. Il benchmark esclude la coda dei job e i provider ed è stato eseguito su una sola
                macchina, quindi l&apos;andamento conta più dei numeri esatti.
              </p>

              <h3>Failure injection</h3>
              <p>
                Venticinque test eseguono lo scheduler su un vero motore SQL in memoria invece che su mock: tick sovrapposti, worker in competizione, un reaper
                che incontra un lock vivo e uno morto, la finestra di backoff, tentativi esauriti e dead letter rimesse in coda, un annullamento in gara con un
                invio, tenant in concorrenza, e il database che sparisce a metà di un tick. Si alternano su un&apos;unica connessione, quindi non mettono alla
                prova più writer. Per quel caso mi affido a come è scritto l&apos;SQL della presa in carico.
              </p>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Limiti e prossimi passi",
          content: (
            <>
              <ul>
                <li>Non c&apos;è uno stack di metriche o di tracing. L&apos;operatore ha i log strutturati e un health check.</li>
                <li>Una sola regione, un solo database e nessuna replica.</li>
                <li>
                  Un solo consumatore pilota, lo Student Assistant di H-FARM, integrato tramite l&apos;adattatore portabile, e 22 invii sul deploy in produzione
                  in un anno: decisamente troppo pochi per dire qualcosa sull&apos;affidabilità sul campo.
                </li>
                <li>Un set di valutazione scritto da me, un solo provider di modelli, nessuno studio con gli utenti e nessun penetration test.</li>
              </ul>
              <p>
                La tesi si chiude con tre direzioni: un adattatore MCP perché qualsiasi framework per agenti possa usare la capability, lasciare che sia
                l&apos;agente a scrivere le preferenze di un utente, con una conferma esplicita, e un secondo consumatore, esterno, per verificare se la
                capability si incorpora con la facilità che il primo lascia intendere.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
