// Each page's title, description and dates, for the prerender and the tests.
// Apart from routes.ts because it holds both languages, and the browser loads
// only its own. Relative imports, as in routes.ts.
import { en, type Content } from "./content/en.ts";
import { it } from "./content/it.ts";
import { PERSON, SITE } from "./content/site.ts";
import { pathFor, type Locale, type Route } from "./routes.ts";

export const contentIn = (locale: Locale): Content => (locale === "it" ? it : en);

// A case study's project, in the page's language.
export const projectIn = ({ project, locale }: Extract<Route, { kind: "case-study" }>) => contentIn(locale).projects.find(({ slug }) => slug === project.slug)!;

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  type: "profile" | "article" | "website";
  indexable: boolean;
  // The day the page's content last changed, for the sitemap's lastmod and
  // the structured data's dateModified. The home page summarises every
  // project, so it takes the review date of the whole site.
  updated: string;
  // The 1200x630 social card a link to the page shows, and its text
  // alternative. A case study has its own, drawn from its title and subtitle;
  // the other pages share the site's. scripts/gen-og-card.mjs draws both.
  image: string;
  imageAlt: string;
}

const SITE_CARD = { image: "/images/og-card.png", imageAlt: `${PERSON.name}, ${PERSON.title}` };

export function metaFor(route: Route): PageMeta {
  const italian = route.locale === "it";
  const path = pathFor(route);
  switch (route.kind) {
    case "home":
      return {
        // The name leads both, so a search for it matches the start of the
        // result; the description stays under the length search results show.
        title: italian ? `${PERSON.name} · ${PERSON.title} a Bologna, Italia` : `${PERSON.name} · ${PERSON.title} in ${PERSON.location}`,
        description: italian
          ? `Sono ${PERSON.name}, AI software engineer a Bologna. Costruisco applicazioni LLM e i sistemi backend che le rendono affidabili.`
          : `I'm ${PERSON.name}, an AI software engineer in ${PERSON.location}. I build LLM applications and the backend systems that keep them reliable.`,
        path,
        type: "profile",
        indexable: true,
        updated: SITE.updated,
        ...SITE_CARD,
      };
    case "case-study": {
      const { title, subtitle } = projectIn(route);
      return {
        title: italian ? `${title} · caso di studio di ${PERSON.name}` : `${title} · case study by ${PERSON.name}`,
        description: italian
          ? `Caso di studio: ${title}, ${subtitle}. L'architettura, la valutazione e i limiti.`
          : `Case study: ${title}, ${subtitle}. Its architecture, how it was evaluated, and its limits.`,
        path,
        type: "article",
        indexable: true,
        updated: route.project.updated,
        image: `/images/og/${route.project.slug}.png`,
        imageAlt: `Case study by ${PERSON.name}: ${title}, ${route.project.subtitle}`,
      };
    }
    case "not-found":
      return {
        title: italian ? `Pagina non trovata · ${PERSON.name}` : `Page not found · ${PERSON.name}`,
        description: italian ? "Questa pagina non esiste." : "This page does not exist.",
        path,
        type: "website",
        indexable: false,
        updated: SITE.updated,
        ...SITE_CARD,
      };
  }
}
