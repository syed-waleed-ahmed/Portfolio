import { StrictMode, type ComponentType } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "@/styles/index.css";
import Page from "@/Page";
import { en } from "@/content/en.ts";
import { matchRoute, type Route } from "@/routes.ts";
import { startOver } from "@/startOver.ts";
import { stayCurrent } from "@/stayCurrent.ts";

// Every page's body is a chunk of its own, loaded before hydration so the
// tree matches the prerendered HTML. The prerender preloads the page's chunk,
// so this await costs no extra round trip. A page in Italian also loads its
// words; a page in English has them in the entry.
type Load = () => Promise<{ default: ComponentType }>;
const caseStudies = import.meta.glob<{ default: ComponentType }>(["./case-studies/*.tsx", "./case-studies/it/*.tsx"]);

function loaderFor(route: Route): Load | undefined {
  const italian = route.locale === "it";
  switch (route.kind) {
    case "home":
      return italian ? () => import("@/pages/it/HomePage") : () => import("@/pages/HomePage");
    case "not-found":
      return () => import("@/pages/NotFoundPage");
    case "case-study":
      return caseStudies[`./case-studies/${italian ? "it/" : ""}${route.project.slug}.tsx`];
  }
}

// While the page slides in from the one before, nothing else is done
// (public/before.js).
declare global {
  interface Window {
    settled?: Promise<void>;
  }
}

const route = matchRoute(window.location.pathname);
const [body, content] = await Promise.all([loaderFor(route)?.(), route.locale === "it" ? import("@/content/it.ts").then(({ it }) => it) : en]).catch(startOver);
await window.settled;

// For whoever looks here.
console.info(`// ${content.words.asides.console}`);

const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <Page route={route} content={content} Body={body?.default} />
  </StrictMode>
);

// Production HTML is prerendered, so React attaches to markup already on
// screen. The dev server serves an empty root and renders from scratch.
if (container.firstElementChild) hydrateRoot(container, app);
else createRoot(container).render(app);

stayCurrent();
