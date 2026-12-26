// The <head> of each prerendered page, as an HTML string. The prerender puts it
// in place of <!--app-head--> in index.html; the client never renders it.
import { education } from "./content/experience.ts";
import { PORTRAIT } from "./content/portrait.ts";
import { PERSON, SITE } from "./content/site.ts";
import { shownSkills } from "./content/skills.ts";
import { contentIn, metaFor, projectIn } from "./meta.ts";
import { absoluteUrl, caseStudyPath, homePath, LOCALES, pathFor, type Route } from "./routes.ts";

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// One graph per page, so every "@id" a node points to is defined in the same
// document and a reader of the markup never has to join script elements.
// "<" is escaped so no string in the data can end the script element early.
const jsonLd = (nodes: object[]) =>
  `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c")}</script>`;

const HOME = `${SITE.url}/`;
const PERSON_ID = `${SITE.url}/#person`;
const WEBSITE_ID = `${SITE.url}/#website`;
// Cloudflare Web Analytics counts page views with no cookie, no stored state
// and no fingerprint. The token is public: it names the www site in the
// Cloudflare account. The CSP allows the beacon's host and the one it reports
// to, and nothing else beyond this origin.
const ANALYTICS_BEACON = `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "7cc3cc615a7a4deb92c4ea97668101db"}'></script>`;
// Google's profile-page markup requires a full date-time; every date uses
// the same form.
const dateTime = (day: string) => `${day}T00:00:00+01:00`;

// The same node on every page, under one "@id", so the home page and each
// case study describe one person.
const person = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: PERSON.name,
  alternateName: PERSON.alternateNames,
  description: `${PERSON.title} in ${PERSON.location}, building LLM applications and the backend systems that keep them reliable.`,
  url: HOME,
  image: `${SITE.url}${PORTRAIT.fallback}`,
  jobTitle: PERSON.title,
  email: `mailto:${PERSON.email}`,
  address: { "@type": "PostalAddress", addressLocality: "Bologna", addressCountry: "IT" },
  alumniOf: [
    { "@type": "CollegeOrUniversity", name: "University of Bologna", sameAs: "https://www.unibo.it/" },
    { "@type": "CollegeOrUniversity", name: "University of Twente", sameAs: "https://www.utwente.nl/" },
    { "@type": "CollegeOrUniversity", name: "NED University of Engineering and Technology", sameAs: "https://www.neduet.edu.pk/" },
  ],
  hasCredential: {
    "@type": "EducationalOccupationalCredential",
    name: education[0]!.degree,
    credentialCategory: "degree",
    recognizedBy: { "@type": "CollegeOrUniversity", name: "University of Bologna" },
  },
  // The fields the case studies show, then every skill the site lists as
  // shown; nothing only familiar from coursework.
  knowsAbout: [
    ...new Set([
      "Large Language Models",
      "LLM Evaluation",
      "Retrieval-Augmented Generation",
      "AI Agents",
      "Backend Engineering",
      "Multi-Tenant Systems",
      "Machine Learning",
      ...shownSkills.flatMap((group) => group.skills),
    ]),
  ],
  knowsLanguage: PERSON.languages.map(({ name }) => name),
  sameAs: [PERSON.links.linkedin, PERSON.links.github, PERSON.links.huggingface],
};

const website = { "@type": "WebSite", "@id": WEBSITE_ID, name: PERSON.name, url: HOME, inLanguage: LOCALES, publisher: { "@id": PERSON_ID } };

function structuredData(route: Route): object[] {
  const meta = metaFor(route);
  const home = absoluteUrl(homePath(route.locale));
  const { projects } = contentIn(route.locale);
  switch (route.kind) {
    case "home":
      return [
        person,
        website,
        {
          "@type": "ProfilePage",
          "@id": `${home}#profile`,
          url: home,
          inLanguage: route.locale,
          name: meta.title,
          isPartOf: { "@id": WEBSITE_ID },
          mainEntity: { "@id": PERSON_ID },
          dateModified: dateTime(meta.updated),
        },
        {
          "@type": "ItemList",
          name: `Case studies by ${PERSON.name}`,
          numberOfItems: projects.length,
          itemListElement: projects.map((project, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: absoluteUrl(caseStudyPath(project.slug, route.locale)),
            name: project.title,
          })),
        },
      ];
    case "case-study": {
      const project = projectIn(route);
      const url = absoluteUrl(meta.path);
      const work =
        project.source.kind === "public"
          ? {
              "@type": "SoftwareSourceCode",
              name: project.title,
              codeRepository: project.source.repository,
              programmingLanguage: project.languages,
              author: { "@id": PERSON_ID },
            }
          : { "@type": "CreativeWork", name: project.title };
      return [
        {
          "@type": "TechArticle",
          "@id": `${url}#article`,
          headline: `${project.title}: ${project.subtitle}`,
          description: project.summary,
          url,
          mainEntityOfPage: url,
          author: { "@id": PERSON_ID },
          publisher: { "@id": PERSON_ID },
          isPartOf: { "@id": WEBSITE_ID },
          datePublished: dateTime(project.published),
          dateModified: dateTime(meta.updated),
          image: absoluteUrl(meta.image),
          about: work,
          inLanguage: route.locale,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: PERSON.name, item: home },
            { "@type": "ListItem", position: 2, name: project.title, item: url },
          ],
        },
        person,
        website,
      ];
    }
    default:
      return [];
  }
}

// The projects stand in a row with two ends (Dock.tsx), and the slide from one to
// another goes by it too (public/before.js).
function besides(route: Route): string[] {
  if (route.kind !== "case-study") return [];
  const { projects } = contentIn(route.locale);
  const at = projects.findIndex(({ slug }) => slug === route.project.slug);
  return (["prev", "next"] as const).flatMap((rel, i) => {
    const other = projects[at - 1 + 2 * i];
    return other ? [`<link rel="${rel}" href="${caseStudyPath(other.slug, route.locale)}" />`] : [];
  });
}

export function renderHead(route: Route): string {
  const meta = metaFor(route);
  const url = absoluteUrl(meta.path);
  // The page in each language, for search engines; English is what they show
  // to a reader of neither.
  const alternates = LOCALES.map((locale) => [locale, absoluteUrl(pathFor({ ...route, locale }))] as const);
  const tags = [
    // Settles the colours and the language. Not deferred: it runs before
    // anything is drawn, so nobody sees the wrong ones first.
    `<script src="/before.js"></script>`,
    ...(route.kind === "home" ? [`<script src="/opening.js"></script>`] : []),
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    meta.indexable ? `<link rel="canonical" href="${url}" />` : `<meta name="robots" content="noindex" />`,
    ...(meta.indexable
      ? [...alternates, ["x-default", alternates[0]![1]] as const].map(([lang, href]) => `<link rel="alternate" hreflang="${lang}" href="${href}" />`)
      : []),
    ...besides(route),
    `<meta property="og:type" content="${meta.type === "article" ? "article" : "website"}" />`,
    `<meta property="og:site_name" content="${escapeHtml(PERSON.name)}" />`,
    `<meta property="og:locale" content="${route.locale === "it" ? "it_IT" : "en_GB"}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${absoluteUrl(meta.image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (route.kind === "home") {
    // Fetched at the priority of the image it is: the portrait the hero shows.
    tags.push(`<link rel="preload" as="image" type="image/avif" imagesrcset="${PORTRAIT.avif}" imagesizes="${PORTRAIT.sizes}" fetchpriority="high" />`);
  }
  const nodes = structuredData(route);
  if (nodes.length) tags.push(jsonLd(nodes));
  tags.push(ANALYTICS_BEACON);
  return tags.join("\n    ");
}
