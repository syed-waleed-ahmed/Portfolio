import { StrictMode, type ComponentType } from "react";
import { renderToString } from "react-dom/server";
import Page from "@/Page";
import HomePage from "@/pages/HomePage";
import ItalianHomePage from "@/pages/it/HomePage";
import NotFoundPage from "@/pages/NotFoundPage";
import { renderHead } from "@/head.ts";
import { contentIn, metaFor } from "@/meta.ts";
import { LOCALES, PAGES, pathFor, type Route } from "@/routes.ts";

// Build-time only: `vite build --ssr` compiles this for Node, and
// scripts/prerender.mjs writes one HTML file per page from it.
const caseStudies = import.meta.glob<{ default: ComponentType }>(["./case-studies/*.tsx", "./case-studies/it/*.tsx"], { eager: true });

// The source module main.tsx loads for a page, as the client build's
// manifest names it, and the page's body.
function bodyOf(route: Route): { module: string; Body: ComponentType | undefined } {
  const folder = route.locale === "it" ? "it/" : "";
  switch (route.kind) {
    case "home":
      return { module: `src/pages/${folder}HomePage.tsx`, Body: route.locale === "it" ? ItalianHomePage : HomePage };
    case "not-found":
      return { module: "src/pages/NotFoundPage.tsx", Body: NotFoundPage };
    case "case-study": {
      const file = `case-studies/${folder}${route.project.slug}.tsx`;
      return { module: `src/${file}`, Body: caseStudies[`./${file}`]?.default };
    }
  }
}

function render(route: Route): string {
  const { Body } = bodyOf(route);
  if (!Body) throw new Error(`no page body for ${pathFor(route)}`);
  return renderToString(
    <StrictMode>
      <Page route={route} content={contentIn(route.locale)} Body={Body} />
    </StrictMode>
  );
}

export const pages = PAGES.map((route) => ({
  path: pathFor(route),
  locale: route.locale,
  alternates: LOCALES.map((locale) => ({ locale, path: pathFor({ ...route, locale }) })),
  indexable: metaFor(route).indexable,
  updated: metaFor(route).updated,
  modules: [bodyOf(route).module, ...(route.locale === "it" ? ["src/content/it.ts"] : [])],
  head: renderHead(route),
  html: render(route),
}));

export { PERSON, SITE } from "@/content/site.ts";
export { RETIRED } from "@/routes.ts";
