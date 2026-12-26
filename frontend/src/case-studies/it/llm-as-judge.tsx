import CaseStudy from "@/components/case-study/CaseStudy";
import Longer from "@/components/case-study/Longer";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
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
      glance={{
        problem:
          "Le AI scrivono più risposte di quante le persone abbiano tempo di valutare. Può farlo un'altra AI, ma tende a preferire la risposta che legge per prima, e quella più lunga.",
        does: "Legge due risposte alla stessa domanda, dà un punteggio a entrambe e dice qual è la migliore. Può giudicare una seconda volta a ordine invertito, per vedere se il vincitore resta lo stesso.",
        result:
          "Ha concordato con il 72% dei voti umani su 30 coppie pubbliche di risposte. È una verifica piccola: il valore vero può stare ovunque tra il 54% e l'85%.",
        catch: "I suoi punteggi servono a confrontare due risposte. Non sono voti che significano qualcosa da soli.",
      }}
      steps={[
        "Dagli una domanda e due risposte. Questa parla di un dolore al petto: una risposta dice di chiedere subito aiuto, l'altra di fare stretching.",
        "Attiva lo scambio, così giudica due volte e la seconda legge le risposte nell'altro ordine.",
        "Premi Compare. Ci mette circa un secondo.",
        "A vince entrambe le volte, di 1,00 e di 0,89 su una scala da -1 a +1, quindi a decidere non è stato l'ordine.",
        "Dice perché, con un punteggio e una frase per ogni risposta.",
      ]}
      shows="Una registrazione della demo online, con il modello che risponde dal vivo. L'esempio è uno di quelli della demo, e facile: mostra come si usa il giudice, non quanto è bravo."
      scene={<Longer />}
      how={{
        plain: (
          <>
            <p>
              Pensa a una degustazione. Se lo stesso bicchiere arriva sempre per primo, non sai più se alla gente piace il vino o il primo sorso. Allora si
              scambiano i bicchieri e si assaggia di nuovo. Qui succede lo stesso con due risposte.
            </p>
            <p>
              Il giudice è un grande modello di AI. Riceve la domanda, le due risposte e che cosa guardare, per esempio quanto sono utili, e deve dare un numero
              a ognuna. Se i numeri e le sue parole non sono d&apos;accordo, vincono i numeri.
            </p>
            <p>
              Avvisa anche quando qualcosa non torna: il vincitore è cambiato con l&apos;ordine, la risposta più lunga ha vinto perché è lunga, o una delle
              risposte prova a farsi dare un bel voto. Un avviso non cambia mai un punteggio. Ti dice di guardare due volte.
            </p>
          </>
        ),
        deep: (
          <>
            <Figure caption="Un giudizio a coppie con l'inversione dell'ordine attiva. Le due chiamate al giudice vengono eseguite in parallelo, tramite Groq, Ollama o qualsiasi API compatibile con OpenAI, dietro un'unica interfaccia.">
              <Diagram
                spec={flow}
                title="Flusso del giudizio a coppie in LLM-as-Judge"
                description="Due output, con il task e i criteri, vengono validati e scansionati alla ricerca di sei pattern di injection. Il giudice viene poi chiamato due volte in parallelo, una volta con l'output A per primo e una volta con l'output B per primo. Entrambe le risposte passano dal parsing rispetto a uno schema, con un solo retry di riparazione, i verdetti vengono uniti e viene alzato un flag se il vincitore cambia con l'ordine; il verdetto con i suoi avvisi viene restituito tramite la libreria, la CLI, l'API o la dashboard."
              />
            </Figure>
            <p>
              Sei modalità di valutazione condividono il motore: a coppie, singola, con riferimento, in classifica, fedeltà nel RAG e traiettorie degli agenti.
              Ogni provider implementa un unico protocollo, quindi il giudice non sa se sta parlando con Groq, con un modello Ollama locale o con un mock nei
              test. I dataset passano da un runner JSONL con checkpoint, e gli esperimenti si possono salvare in SQLite o Postgres e confrontare.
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
                <strong>Nessun fallback silenzioso.</strong> Il passaggio a un altro provider dopo un errore è opt-in, perché il verdetto di un giudice diverso
                è una misura diversa.
              </li>
            </ul>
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
              seconda occhiata, e un&apos;injection che evita i pattern non viene segnalata.
            </p>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              Ho preso 30 coppie di risposte su cui degli esperti avevano già votato e ho fatto votare anche il giudice. Ha concordato con il 72% dei loro voti,
              mentre dare sempre il voto più comune avrebbe coinciso con il 49%. Trenta coppie sono poche, quindi è un risultato promettente, non una prova.
            </p>
            <p>
              Due persone davanti alla stessa coppia erano d&apos;accordo tra loro circa due volte su tre. Insomma, non sono sicuri nemmeno gli umani, il che
              consola la macchina e nessun altro.
            </p>
          </>
        ),
        deep: (
          <>
            <p>
              Le coppie sono un campione casuale fisso di primi turni dai giudizi umani di MT-Bench. Il giudice predefinito, gpt-oss-120b su Groq, ha letto ogni
              coppia in entrambi gli ordini, e i suoi verdetti sono stati confrontati con 57 voti di esperti:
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
              scelto la risposta più lunga nel 65,3% dei voti e le persone nel 63,3%, uno scarto troppo incerto per confermare o escludere un bias di lunghezza.
            </p>
            <p>
              MT-Bench è pubblico e risale al 2023, quindi il modello del giudice potrebbe averlo visto in addestramento, e l&apos;accordo su risposte di chat
              generiche non si trasferisce a un altro compito. Il comando validate del repository permette a chiunque di misurare le stesse cose sulle proprie
              coppie etichettate.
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
      }}
      limits={
        <ul>
          <li>
            È stato confrontato con le persone solo su risposte di chat generiche. Su testi medici o legali, per esempio, non lo sa ancora nessuno, me compreso.
          </li>
          <li>Può indicare un bias, ma non eliminarlo. Lo scambio è disattivato finché non lo attivi.</li>
          <li>La demo online ha un limite per visita e per giorno, perché il modello che c&apos;è dietro non è gratis.</li>
          <li>Prossimo passo: altre delle 906 coppie con voti pubblici. A circa 50 al giorno con il piano gratuito, è più pazienza che scienza.</li>
        </ul>
      }
    />
  );
}
