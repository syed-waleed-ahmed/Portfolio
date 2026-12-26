// Every page the site has and its URL (meta.ts has its metadata). The
// prerender writes one HTML file per entry in PAGES, the client hydrates
// whichever matches its URL, and the sitemap is generated from the same list,
// so a page cannot exist in one place and be missing from another.
// Relative imports, not "@/": the Node tests and the prerender load this file
// without a bundler.
import { projects, projectBySlug, type Project } from "./content/projects.ts";
import { SITE } from "./content/site.ts";

// Each page exists in both languages: English at its own address, Italian at
// the same address under /it.
export type Locale = "en" | "it";
export const LOCALES: Locale[] = ["en", "it"];

export type Route =
  | { kind: "home"; locale: Locale }
  | { kind: "case-study"; locale: Locale; project: Project }
  | { kind: "not-found"; locale: Locale };

export const homePath = (locale: Locale) => (locale === "it" ? "/it/" : "/");
export const caseStudyPath = (slug: string, locale: Locale) => `${homePath(locale)}work/${slug}/`;

export function pathFor(route: Route): string {
  switch (route.kind) {
    case "home":
      return homePath(route.locale);
    case "case-study":
      return caseStudyPath(route.project.slug, route.locale);
    case "not-found":
      return `${homePath(route.locale)}404`;
  }
}

// Cloudflare serves /work/x/index.html at /work/x/ and redirects /work/x to
// it, so a missing trailing slash is accepted here too.
export function matchRoute(pathname: string): Route {
  const full = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const locale: Locale = full.startsWith("/it/") ? "it" : "en";
  const path = locale === "it" ? full.slice(3) : full;
  if (path === "/") return { kind: "home", locale };
  const slug = /^\/work\/([a-z0-9-]+)\/$/.exec(path)?.[1];
  const project = slug ? projectBySlug(slug) : undefined;
  return project ? { kind: "case-study", locale, project } : { kind: "not-found", locale };
}

// The same page in the other language.
export const inOtherLanguage = (route: Route): Route => ({ ...route, locale: route.locale === "it" ? "en" : "it" });

// The pages the prerender writes. The 404 pages are written to dist/404.html
// and dist/it/404.html, which the Worker serves for any unknown path.
export const PAGES: Route[] = LOCALES.flatMap((locale): Route[] => [
  { kind: "home", locale },
  ...projects.map((project): Route => ({ kind: "case-study", locale, project })),
  { kind: "not-found", locale },
]);

// Addresses of pages the site no longer has, and where each leads now. The
// prerender writes a permanent redirect for each, so an old link or a search
// result does not end at the 404 page.
export const RETIRED: Record<string, string> = { "/privacy/": "/" };

export const absoluteUrl = (path: string) => `${SITE.url}${path}`;
