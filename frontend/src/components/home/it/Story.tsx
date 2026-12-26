import ExternalLink from "@/components/ui/ExternalLink";

// The running text of About, in Italian; ../Story.tsx is the English.
export default function Story() {
  return (
    <>
      <p>
        Tratto una chiamata a un modello come qualunque altra dipendenza che può fallire. Ha un timeout, una politica di retry e un test con un finto modello, e
        faccio girare una valutazione prima di mandare in produzione una modifica. L&apos;abitudine viene dalla tesi, dove il bug peggiore era un promemoria che
        non arrivava senza che nessuno se ne accorgesse.
      </p>
      <p>
        Sono arrivato al software dall&apos;ingegneria elettrica. Poi un traineeship in una compagnia assicurativa mi ha portato da un team IT all&apos;altro, e
        lì ho imparato a seguire un sistema intero, dallo schema del database al deploy.
      </p>
      <h3 className="subhead">Open source</h3>
      <p>Invio correzioni a strumenti di osservabilità per LLM, SDK, framework per agenti e applicazioni. Sei sono state integrate:</p>
      <ul>
        <li>
          Una in <ExternalLink href="https://github.com/google/adk-python/commit/3cd1696">Google ADK</ExternalLink>. Un tool di ricerca passava al modello un
          oggetto stampato invece del testo della risposta.
        </li>
        <li>
          Due in <ExternalLink href="https://github.com/tensorpass/aiconnect/pull/916">AI Connect</ExternalLink>. Le richieste che impostavano l&apos;opzione di
          velocità di Anthropic venivano rifiutate, e alcune pagine mostravano due volte il pulsante della chat.
        </li>
        <li>
          Tre in <ExternalLink href="https://github.com/dreamshiftdev/dreamshift/pull/7821">Dreamshift</ExternalLink>. I server di sviluppo di due chat potevano
          ricevere la stessa porta, alcuni modelli giravano con la finestra di contesto sbagliata, e una richiesta rifiutata dal modello finiva in una chat
          vuota.
        </li>
      </ul>
      <p>
        Altre sono in revisione, per esempio in <ExternalLink href="https://github.com/Arize-ai/phoenix/pull/18744">Arize Phoenix</ExternalLink> e{" "}
        <ExternalLink href="https://github.com/microsoft/semantic-kernel/pull/15127">Microsoft Semantic Kernel</ExternalLink>. Ogni correzione ha un test di
        regressione. A dicembre 2026 avevo 22 pull request aperte (l&apos;
        <ExternalLink href="https://github.com/search?q=author%3Asyed-waleed-ahmed+is%3Apr+-user%3Asyed-waleed-ahmed&type=pullrequests">
          elenco completo
        </ExternalLink>{" "}
        è su GitHub). Ne avevo anche revisionate 55 di altri in OpenInference, Google ADK, Strands e AI Connect, e le ho eseguite tutte prima in locale.
      </p>
    </>
  );
}
