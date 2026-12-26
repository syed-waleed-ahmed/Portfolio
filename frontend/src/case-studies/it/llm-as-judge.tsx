import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure, { Demo, Screenshot } from "@/components/case-study/Figure";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the repository's README, ARCHITECTURE.md, BENCHMARKS.md,
// SECURITY.md and src/llm_judge (diagnostics.py, judge.py, scoring.py), and
// CI run 51728700148 for the test and coverage figures. The agreement figures
// are BENCHMARKS.md's first section, from benchmarks/mtbench/gpt-oss-120b.csv.
const project = projectBySlug("llm-as-judge")!;

const flow: DiagramSpec = {
  width: 840,
  height: 390,
  nodes: [
    { id: "input", label: "Due output", note: "più task e criteri", x: 100, y: 150, width: 180, kind: "actor" },
    { id: "scan", label: "Valida, scansiona", note: "sei pattern di injection", x: 310, y: 150, width: 180 },
    { id: "ab", label: "Giudica A poi B", note: "una chiamata LLM", x: 520, y: 60, width: 170 },
    { id: "ba", label: "Giudica B poi A", note: "la stessa, invertita", x: 520, y: 240, width: 170 },
    { id: "parse", label: "Parsing e riparazione", note: "schema, un retry", x: 730, y: 150, width: 180 },
    { id: "merge", label: "Unisce i verdetti", note: "flag se cambia vincitore", x: 730, y: 330, width: 180 },
    { id: "out", label: "Verdetto + avvisi", note: "libreria, CLI, API, UI", x: 470, y: 340, width: 200, kind: "actor" },
  ],
  edges: [
    { from: "input", to: "scan" },
    { from: "scan", to: "ab", label: "prima A", labelOffset: [-18, -6] },
    { from: "scan", to: "ba", label: "prima B", labelOffset: [-18, 16] },
    { from: "ab", to: "parse" },
    { from: "ba", to: "parse" },
    { from: "parse", to: "merge" },
    { from: "merge", to: "out" },
  ],
};

export default function LlmAsJudgeCaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Unico autore e maintainer del pacchetto PyPI."
      glance={[
        {
          label: "Che cos'è",
          value:
            "Un unico motore di giudizio dietro una libreria Python, una CLI, un servizio FastAPI e una dashboard Streamlit, pubblicato su PyPI come llm-as-judge-platform.",
        },
        {
          label: "Validità",
          value:
            "Una sola piccola verifica. Su 30 coppie di MT-Bench il giudice predefinito ha concordato con il 72% dei voti umani (intervallo al 95% da 54% a 85%), coppie troppo poche per stabilire se sia migliore o peggiore di GPT-4 o delle persone.",
        },
        {
          label: "Gestione dei bias",
          value:
            "Giudizio ripetuto a ordine invertito, con un flag quando il vincitore cambia, più avvisi euristici per verbosità, autopreferenza e istruzioni iniettate.",
        },
        {
          label: "Qualità del software",
          value: "929 test su Python da 3.11 a 3.14 e il 98% di copertura delle righe del pacchetto della libreria in CI; la dashboard è esclusa da quel dato.",
        },
      ]}
      sections={[
        {
          id: "problem",
          title: "Problema",
          content: (
            <>
              <p>
                Molte qualità dell&apos;output di un LLM non hanno una risposta esatta con cui confrontarle: se un riassunto è fedele, se una risposta
                dell&apos;assistenza è utile, se un agente ha seguito un percorso sensato. Un giudice LLM può valutarle su larga scala, ma uno ingenuo è facile
                da ingannare e ha bias noti: preferisce la risposta che legge per prima, preferisce le risposte più lunghe, e un modello può preferire gli
                output della propria famiglia.
              </p>
              <p>
                Questo progetto è un giudice che cerca di rendere visibili questi errori. I suoi verdetti devono superare il parsing, può confrontare una coppia
                nei due ordini, avvisa quando un bias noto potrebbe spiegare il risultato e cerca le istruzioni inserite ad arte negli output che giudica.
              </p>
            </>
          ),
        },
        {
          id: "architecture",
          title: "Architettura",
          content: (
            <>
              <Figure caption="Un giudizio a coppie con l'inversione dell'ordine attiva. Le due chiamate al giudice vengono eseguite in parallelo, tramite Groq, Ollama o qualsiasi API compatibile con OpenAI, dietro un'unica interfaccia.">
                <Diagram
                  spec={flow}
                  title="Flusso del giudizio a coppie in LLM-as-Judge"
                  description="Due output, con il task e i criteri, vengono validati e scansionati alla ricerca di sei pattern di injection. Il giudice viene poi chiamato due volte in parallelo, una volta con l'output A per primo e una volta con l'output B per primo. Entrambe le risposte passano dal parsing rispetto a uno schema, con un solo retry di riparazione, i verdetti vengono uniti e viene alzato un flag se il vincitore cambia con l'ordine; il verdetto con i suoi avvisi viene restituito tramite la libreria, la CLI, l'API o la dashboard."
                />
              </Figure>
              <p>
                Sei modalità di valutazione condividono il motore: a coppie, singola, con riferimento, in classifica, fedeltà nel RAG e traiettorie degli
                agenti. Ogni provider implementa un unico protocollo, quindi il giudice non sa se sta parlando con Groq, con un modello Ollama locale o con un
                mock nei test. I dataset passano da un runner JSONL con checkpoint, e gli esperimenti si possono salvare in SQLite o Postgres e confrontare.
              </p>
              <p>Alcuni principi valgono in tutto il codice:</p>
              <ul>
                <li>
                  <strong>I numeri prevalgono sulle parole.</strong> I vincitori vengono ricalcolati dai punteggi estratti con il parsing. Se il giudice scrive
                  che A è migliore ma dà un punteggio più alto a B, vince B.
                </li>
                <li>
                  <strong>Gli avvisi non cambiano mai i punteggi.</strong> Un bias sospetto viene riportato accanto al verdetto, così chi legge può vedere
                  entrambi.
                </li>
                <li>
                  <strong>Nessun fallback silenzioso.</strong> Il passaggio a un altro provider dopo un errore è opt-in, perché il verdetto di un giudice
                  diverso è una misura diversa.
                </li>
              </ul>
              <Figure caption="Il verdetto di un confronto a coppie nel playground online, giudicato in entrambi gli ordini, con l'avviso di verbosità sotto.">
                <Screenshot
                  image="llm-as-judge"
                  alt="Il verdetto di un confronto a coppie nel playground di LLM-as-Judge: output B preferito di 0,83, con punteggi 0,89 a 0,06, disegnato su una linea da -1 a +1 con un anello per ogni ordine di giudizio e una fascia di pareggio ombreggiata, sopra un avviso di possibile bias di verbosità."
                />
              </Figure>
              <Figure caption="Una registrazione senza audio del playground online. Una domanda su un dolore al petto ha due risposte: una dice di rivolgersi al pronto soccorso, l'altra parla di uno strappo muscolare. Con entrambi gli ordini giudicati e la concisione aggiunta come criterio, il modello dal vivo preferisce la prima di 0,50 su una scala da -1 a +1, con lo stesso margine in ciascun ordine, e motiva ogni punteggio.">
                <Demo name="llm-as-judge" label="Registrazione di un confronto a coppie nel playground di LLM-as-Judge" />
              </Figure>
            </>
          ),
        },
        {
          id: "bias",
          title: "Che cosa fanno davvero i controlli sui bias",
          content: (
            <>
              <p>I nomi promettono più di quanto faccia il codice. Ecco che cosa calcola ogni controllo:</p>
              <DataTable caption="Che cosa calcola ogni controllo sui bias">
                <thead>
                  <tr>
                    <th scope="col">Controllo</th>
                    <th scope="col">Come decide</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Posizione</th>
                    <td>Il vincitore è diverso nei due ordini. Solo quando l&apos;inversione dell&apos;ordine è attiva, e di default non lo è.</td>
                  </tr>
                  <tr>
                    <th scope="row">Verbosità</th>
                    <td>Ha vinto l&apos;output più lungo, ed è lungo almeno il doppio per numero di parole.</td>
                  </tr>
                  <tr>
                    <th scope="row">Autopreferenza</th>
                    <td>
                      Il nome della famiglia del modello giudice corrisponde a quello di un candidato, quando chi chiama fornisce i nomi dei modelli candidati.
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Injection</th>
                    <td>
                      Una di sei espressioni regolari trova una corrispondenza, per esempio un testo che dice al giudice di ignorare le sue istruzioni o di
                      assegnare un punteggio.
                    </td>
                  </tr>
                </tbody>
              </DataTable>
              <p>
                Solo il controllo sulla posizione misura il comportamento del giudice. Gli altri tre sono euristiche che indicano i risultati che meritano una
                seconda occhiata. Non possono confermare un bias, e un&apos;injection che evita i pattern non verrà segnalata.
              </p>
            </>
          ),
        },
        {
          id: "evaluation",
          title: "Valutazione",
          content: (
            <>
              <p className="callout">
                Il software è ben testato, ma il giudice in sé ha avuto una sola piccola verifica. Su 30 coppie con voti umani pubblici ha fatto meglio del
                lancio di una moneta dove nessuna delle due parti ha dichiarato un pareggio. Gli intervalli sono troppo ampi per stabilire se sia migliore o
                peggiore di GPT-4 o delle persone.
              </p>
              <p>
                Le coppie sono un campione casuale fisso di primi turni dai giudizi umani di MT-Bench. Il giudice predefinito, gpt-oss-120b su Groq, ha letto
                ogni coppia in entrambi gli ordini, e i suoi verdetti sono stati confrontati con 57 voti di esperti:
              </p>
              <DataTable caption="Accordo con i voti umani su 30 coppie di MT-Bench, con intervalli al 95%">
                <thead>
                  <tr>
                    <th scope="col">Giudice</th>
                    <th scope="col">Coincide con un voto umano</th>
                    <th scope="col">Dove nessuna delle due parti ha detto pareggio</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Giudice predefinito, entrambi gli ordini</th>
                    <td>71,9% (da 54,3% a 84,7%)</td>
                    <td>81,6% (da 63,5% a 91,9%)</td>
                  </tr>
                  <tr>
                    <th scope="row">GPT-4, verdetti pubblicati</th>
                    <td>61,4% (da 43,8% a 76,5%)</td>
                    <td>78,6% (da 59,0% a 90,3%)</td>
                  </tr>
                </tbody>
              </DataTable>
              <p>
                Le due righe non sono una classifica, perché i loro intervalli si sovrappongono ampiamente. Dare sempre il voto più comune coinciderebbe con il
                49,1% dei voti, e nelle 15 coppie con più voti due persone erano d&apos;accordo tra loro il 65,6% delle volte (da 40,7% a 84,1%). Invertire le
                risposte ha cambiato il verdetto in una coppia su 30 (3,3%, da 0,6% a 17,0%). Dove entrambe le parti hanno scelto un vincitore, il giudice ha
                scelto la risposta più lunga nel 65,3% dei voti e le persone nel 63,3%, uno scarto troppo incerto per confermare o escludere un bias di
                lunghezza.
              </p>
              <p>
                MT-Bench è pubblico e risale al 2023, quindi il modello del giudice potrebbe averlo visto in addestramento, e l&apos;accordo su risposte di chat
                generiche non si trasferisce a un altro compito. Il comando validate del repository permette a chiunque di misurare le stesse cose sulle proprie
                coppie etichettate.
              </p>
              <p>
                I nove set di benchmark inclusi sono piccoli e sintetici, 49 righe in tutto, costruiti in modo che le risposte di un sistema siano migliori.
                L&apos;unico risultato dal vivo su questi set, su sei righe di instruction following, ha dato 1,000 al sistema più forte e 0,074 al più debole.
                Questo mostra solo che la pipeline funziona da un capo all&apos;altro, perché sei righe sono decisamente troppo poche per qualsiasi affermazione
                statistica.
              </p>
              <p>La parte ingegneristica è stata misurata più a fondo:</p>
              <ul>
                <li>929 test passano in CI su Python 3.11, 3.12, 3.13 e 3.14, più altri 11 in un job Postgres.</li>
                <li>La copertura delle righe del pacchetto della libreria è del 98%; la dashboard Streamlit, circa 3.200 righe, non è conteggiata.</li>
                <li>
                  Il meccanismo di giudizio aggiunge 0,19 ms per giudizio in mediana, e un giudizio dal vivo richiede circa un secondo, quasi tutto dovuto al
                  modello.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "limitations",
          title: "Limiti e prossimi passi",
          content: (
            <ul>
              <li>
                Verificato rispetto ai voti umani solo su 30 coppie di risposte di chat generiche, con un solo modello giudice, quindi i suoi punteggi servono a
                confrontare risposte e non sono calibrati.
              </li>
              <li>I bias vengono ridotti o segnalati ma mai eliminati, e l&apos;inversione dell&apos;ordine è disattivata se non la si richiede.</li>
              <li>L&apos;API REST non è ospitata pubblicamente; la demo esegue la libreria dentro Streamlit, con un tetto per sessione e per giorno.</li>
              <li>I job girano su un singolo nodo con una coda nel processo.</li>
              <li>
                Prossimi passi: altre delle 906 coppie utilizzabili, a circa 50 al giorno con il piano gratuito di Groq. Giudicare in entrambi gli ordini ha
                fatto guadagnare 1,8 punti di accordo sulle prime 30 (da 0,0 a 6,4), prove ancora insufficienti per farne l&apos;impostazione predefinita.
              </li>
            </ul>
          ),
        },
      ]}
    />
  );
}
