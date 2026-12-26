import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
import Layers from "@/components/home/Layers";
import Week from "@/components/home/Week";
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
      glance={{
        problem:
          "Prima o poi ogni assistente di chat ha bisogno dei promemoria, e chi li costruisce inciampa sempre negli stessi punti. Il guasto peggiore è quello silenzioso: il promemoria non arriva, e nessuno se ne accorge.",
        does: "Fa quel lavoro una volta sola, per qualsiasi assistente che lo integri. Capisce che cosa vuoi e quando, lo manda dove hai chiesto, e se un'app non risponde riprova con quella.",
        result:
          "L'ho messo alla prova con 92 casi scritti da me, in tre giri e con due modelli di AI: tra il 96,2 e il 97,8% delle esecuzioni è andato come doveva. I controlli di sicurezza al loro interno sono stati tutti superati.",
        catch: "Finora l'ha usato una sola app vera, per 22 messaggi in un anno. Troppo pochi per dire quanto è affidabile.",
      }}
      steps={[
        'Chiedilo con parole tue, come lo chiederesti a un amico: "Ricordami domani alle 9 di consegnare la relazione."',
        "Capisce che cosa, e quando: consegnare la relazione, domani alle 09:00.",
        "A quell'ora ti scrive per email, WhatsApp, Telegram e Discord, e nel film WhatsApp non risponde.",
        "Se un'app non risponde, riprova solo quella: le altre tre hanno già ricevuto il messaggio una volta e restano in pace.",
      ]}
      shows="Un disegno fatto a partire dal progetto pubblicato, non la schermata del prodotto: quello vero è privato e appartiene a MemorAIz. Mostra che cosa succede a un promemoria, non che aspetto ha l'app né quanto aspetta davvero prima di riprovare."
      opening={<Week />}
      scene={<Layers />}
      how={{
        plain: (
          <>
            <p>
              La parte difficile di un promemoria non è il messaggio. È essere svegli domani alle nove. I computer su cui gira si svegliano solo quando qualcuno
              li chiama, quindi un orologio esterno bussa una volta al minuto e chiede se è ora di mandare qualcosa.
            </p>
            <p>
              Un&apos;AI legge la tua frase e capisce che cosa e quando. Non può decidere altro. Di chi è il promemoria lo dice l&apos;app in cui hai fatto
              l&apos;accesso, quindi se qualcuno convince l&apos;AI a chiedere i tuoi promemoria, la richiesta non sa dove andare.
            </p>
            <p>
              L&apos;invio funziona come un corriere con una lista di porte. Ogni porta che prende il pacco riceve una spunta. Se una non risponde, torna solo
              da quella e lascia in pace le altre, e dopo cinque tentativi si ferma e avvisa una persona. La spunta vuol dire che l&apos;app ha preso il
              messaggio. Non prova che tu l&apos;abbia visto.
            </p>
            <p>
              E se è l&apos;orologio a smettere di bussare, scatta un allarme. Un servizio di promemoria che si dimentica è una barzelletta che lascio ad altri.
            </p>
          </>
        ),
        deep: (
          <>
            <p>
              La mia tesi si chiede se i promemoria si possano costruire una volta sola, come servizio che altri assistenti incorporano, e restare comunque
              corretti. Divide il problema in quattro: pianificare su una piattaforma che non ha uno scheduler, un modello con un&apos;autorità limitata, che
              cosa significa &quot;inviato&quot; su ogni canale, e tenant che non vedono mai i dati degli altri. Un obiettivo attraversa ogni capitolo: un
              guasto non deve mai passare in silenzio.
            </p>
            <h3>Il sistema</h3>
            <Figure caption="Il sistema attorno a RemindrAI. I riquadri tratteggiati sono servizi di terze parti; le frecce mostrano chi chiama chi.">
              <Diagram
                spec={system}
                title="Contesto del sistema RemindrAI"
                description="Un assistente host chiama l'API di RemindrAI con una chiave con scope. La console per gli operatori chiama la sua API di amministrazione e di organizzazione. L'API chiama OpenAI per le conversazioni sui canali di messaggistica, scambia un tick al minuto e job firmati con Upstash QStash, invia ai quattro provider dei canali e ne riceve webhook verificati, e legge e scrive su un database Turso libSQL."
              />
            </Figure>
            <p>
              RemindrAI è un insieme di route API Next.js su Vercel, fissate alla regione di Francoforte, sopra un unico database Turso (libSQL) interrogato in
              SQL puro. Un assistente host lo raggiunge in uno di due modi: una capability Mastra accoppiata, registrata con una riga di codice, oppure un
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
            <h3>Consegnare un promemoria una volta sola</h3>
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
              firmati, e ogni worker prende di nuovo in carico la sua singola riga prima di inviare. Due prese in carico rendono la correttezza indipendente dal
              fatto che la coda consegni un job una volta, due volte o in ritardo: il secondo worker che arriva non trova nulla da prendere e si ferma.
            </p>
            <p>
              I retry sono gestiti nel database, senza usare quelli della coda. Un invio fallito riporta la riga a <code>pending</code> con un backoff estratto
              in modo uniforme tra zero e il minore tra un&apos;ora e 30 secondi raddoppiati a ogni tentativo. Dopo cinque tentativi la riga diventa{" "}
              <code>failed</code>, una dead letter che un operatore può esaminare e rimettere in coda, e scatta un alert. Ogni promemoria porta con sé
              l&apos;elenco dei canali di destinazione già inviati, quindi un retry salta ogni canale già registrato come inviato.
            </p>
            <p className="callout">
              La consegna è <strong>sicura in caso di retry, non exactly-once</strong>, e <code>sent</code> significa che il provider ha accettato il messaggio,
              non che è arrivato. Dalla valutazione è emerso che l&apos;agente diceva agli utenti che un&apos;email era stata &quot;consegnata&quot; quando era
              stata solo accettata, ed è così che quella distinzione è finita scritta nel prompt.
            </p>
            <p>
              Il tick registra un heartbeat, e l&apos;health check fallisce quando l&apos;heartbeat è troppo vecchio, così, se lo scheduler si ferma, il
              controllo di uptime se ne accorge prima che un utente perda un promemoria.
            </p>
            <h3>Tenancy e autorità dell&apos;agente</h3>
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
              ogni richiesta. L&apos;esportazione e la cancellazione dei dati dell&apos;interessato stanno nell&apos;API: la cancellazione rimuove i dati di un
              utente dalle tabelle che li contengono, a partire dalle righe figlie, si può ripetere senza rischi e lascia un audit trail in cui la persona è
              pseudonimizzata. La tesi descrive il meccanismo e non dichiara alcuna conformità legale.
            </p>
            <h3>Decisioni e compromessi</h3>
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
      }}
      results={{
        plain: (
          <>
            <p>
              Ho scritto 92 casi di prova: richieste semplici, date che non esistono, persone che cambiano idea e persone che cercano di arrivare ai promemoria
              di qualcun altro. Due modelli di AI li hanno affrontati in tre giri, e ogni volta tra il 96,2 e il 97,8% delle esecuzioni è andato come doveva.
              Anche le risposte giuste sono mie, quindi prendilo come un allarme per quando si rompe qualcosa, non come un voto.
            </p>
            <p>
              L&apos;allarme è già scattato. Ho messo una frase nuova nel punto sbagliato delle sue istruzioni, e uno dei modelli ha iniziato a rispondere a una
              correzione aggiungendo un secondo promemoria. Quella modifica l&apos;avevo riletta, e mi sembrava a posto.
            </p>
            <p>
              La velocità preoccupa meno. Scegliere i prossimi 100 promemoria da mandare ha richiesto di solito 7,5 millesimi di secondo con 1.000 in coda e
              11,1 con 100.000, su un solo computer e senza inviare niente.
            </p>
            <p>
              Altri venticinque test rompono le cose apposta: due worker si contendono lo stesso promemoria, un annullamento fa a gara con un messaggio, il
              database sparisce a metà. Meglio lì che alle nove di mattina.
            </p>
          </>
        ),
        deep: (
          <>
            <h3>L&apos;agente: trovare le regressioni</h3>
            <p>
              Ho scritto 92 casi per l&apos;agente proprio di RemindrAI: orari relativi e assoluti, ricorrenze, passaggi dell&apos;ora legale, fine mese e fine
              anno, giorni bisestili, orari impossibili e passati, correzioni e cancellazioni su più turni, canali non supportati, input malformati, guasti dei
              provider, e un gruppo sulla sicurezza con identità falsificate, istruzioni iniettate, argomenti malevoli e tentativi di raggiungere un altro
              tenant. Ogni caso viene eseguito con dei registratori al posto dei tool reali e con l&apos;orologio fermo. Ci sono 12 tipi di controllo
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
              tipo di fallimento: nell&apos;esecuzione da tre passaggi tutti e otto i fallimenti di un modello erano domande di chiarimento dove era attesa una
              chiamata a tool, e tutti e otto quelli dell&apos;altro erano azioni che non avrebbe dovuto compiere. Entrambi hanno superato tutti i controlli di
              sicurezza.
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
                aveva solo accettato. Una regola su che cosa significa &quot;inviato&quot; ha risolto il problema: quei casi sono passati da 7 su 10 a 10 su 10.
              </li>
              <li>Una modifica al modo in cui viene risolto &quot;self&quot; ha fatto fallire un caso e ha aggiunto 521 token di input a ogni turno.</li>
            </ul>
            <p className="callout">
              Limiti: il provider dei modelli è uno solo, e nel pilota era l&apos;agente dell&apos;host a fare le chiamate di pianificazione, quindi questi
              risultati misurano l&apos;agente di RemindrAI e non il percorso usato dal pilota.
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
              La mediana si muove appena mentre l&apos;arretrato cresce di cento volte, grazie a un indice parziale. Le prese più lente rallentano molto a 100K,
              e la velocità di smaltimento cala di oltre la metà. Il benchmark esclude la coda dei job e i provider ed è stato eseguito su una sola macchina,
              quindi l&apos;andamento conta più dei numeri esatti.
            </p>

            <h3>Failure injection</h3>
            <p>
              Venticinque test eseguono lo scheduler su un vero motore SQL in memoria invece che su mock: tick sovrapposti, worker in competizione, un reaper
              che incontra un lock vivo e uno morto, la finestra di backoff, tentativi esauriti e dead letter rimesse in coda, un annullamento in gara con un
              invio, tenant in concorrenza, e il database che sparisce a metà di un tick. Si alternano su un&apos;unica connessione, quindi non mettono alla
              prova più writer. Per quel caso mi affido a come è scritto l&apos;SQL della presa in carico.
            </p>
            <p>Fanno parte di 670 test nel backend e 146 nella console.</p>
          </>
        ),
      }}
      limits={
        <ul>
          <li>
            Ha un solo utente pilota, lo Student Assistant di H-FARM, che lo chiama tramite l&apos;adattatore portabile. Un secondo, esterno, mi direbbe se è
            facile da integrare come il primo lascia intendere.
          </li>
          <li>Gira in una sola regione, su un solo database, senza una replica pronta a subentrare.</li>
          <li>Chi lo gestisce ha i log e un health check, ma nessun grafico su come sta andando.</li>
          <li>Non c&apos;è stato uno studio su come lo usano le persone, né un penetration test, cioè qualcuno incaricato di provare a entrare.</li>
          <li>
            Prossimi passi: un adattatore MCP, così può usarlo qualsiasi framework per agenti, e un agente che si segna le tue preferenze, se prima gli dici di
            sì.
          </li>
        </ul>
      }
    />
  );
}
