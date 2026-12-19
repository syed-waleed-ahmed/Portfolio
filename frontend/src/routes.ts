// Every page the site has, its URL and its metadata. The prerender writes one
// HTML file per entry in PAGES, the client hydrates whichever matches its URL,
// and the sitemap is generated from the same list, so a page cannot exist in
// one place and be missing from another.
// Relative imports, not "@/": the Node tests and the prerender load this file
// without a bundler.
import { projects, projectBySlug, type Project } from "./content/projects.ts";
import { PERSON, SITE } from "./content/site.ts";

export type Route =
  | { kind: "home" }
  | { kind: "case-study"; project: Project }
  | { kind: "not-found" };

export const caseStudyPath = (slug: string) => `/work/${slug}/`;

export function pathFor(route: Route): string {
  switch (route.kind) {
    case "home":
      return "/";
    case "case-study":
      return caseStudyPath(route.project.slug);
    case "not-found":
      return "/404";
  }
}

// Cloudflare serves /work/x/index.html at /work/x/ and redirects /work/x to
// it, so a missing trailing slash is accepted here too.
export function matchRoute(pathname: string): Route {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (path === "/") return { kind: "home" };
  const slug = /^\/work\/([a-z0-9-]+)\/$/.exec(path)?.[1];
  const project = slug ? projectBySlug(slug) : undefined;
  return project ? { kind: "case-study", project } : { kind: "not-found" };
}

// The pages the prerender writes. The 404 page is written to dist/404.html,
// which Cloudflare serves for any unknown path.
export const PAGES: Route[] = [
  { kind: "home" },
  ...projects.map((project): Route => ({ kind: "case-study", project })),
  { kind: "not-found" },
];

// Addresses of pages the site no longer has, and where each leads now. The
// prerender writes a permanent redirect for each, so an old link or a search
// result does not end at the 404 page.
export const RETIRED: Record<string, string> = { "/privacy/": "/" };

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
  switch (route.kind) {
    case "home":
      return {
        // The name leads both, so a search for it matches the start of the
        // result; the description stays under the length search results show.
        title: `${PERSON.name} · ${PERSON.title} in ${PERSON.location}`,
        description: `I'm ${PERSON.name}, an AI software engineer in ${PERSON.location}. I build LLM applications and the backend systems that keep them reliable.`,
        path: "/",
        type: "profile",
        indexable: true,
        updated: SITE.updated,
        ...SITE_CARD,
      };
    case "case-study":
      return {
        title: `${route.project.title} · case study by ${PERSON.name}`,
        description: `Case study: ${route.project.title}, ${route.project.subtitle}. Its architecture, how it was evaluated, and its limits.`,
        path: caseStudyPath(route.project.slug),
        type: "article",
        indexable: true,
        updated: route.project.updated,
        image: `/images/og/${route.project.slug}.png`,
        imageAlt: `Case study by ${PERSON.name}: ${route.project.title}, ${route.project.subtitle}`,
      };
    case "not-found":
      return {
        title: `Page not found · ${PERSON.name}`,
        description: "This page does not exist.",
        path: "/404",
        type: "website",
        indexable: false,
        updated: SITE.updated,
        ...SITE_CARD,
      };
  }
}

export const absoluteUrl = (path: string) => `${SITE.url}${path}`;
