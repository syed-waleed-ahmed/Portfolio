import type { ComponentType } from "react";
import Backdrop from "@/components/layout/Backdrop";
import Dock from "@/components/layout/Dock";
import InPageLinks from "@/components/layout/InPageLinks";
import SiteFooter from "@/components/layout/SiteFooter";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import type { Content } from "@/content/en.ts";
import type { Route } from "@/routes.ts";
import { ContentContext } from "@/useContent.ts";

interface Props {
  route: Route;
  // The words of the page's language, loaded like the body.
  content: Content;
  // The page's body, loaded before render by the caller: statically on the
  // server, as its own chunk in the browser, so a page never downloads
  // another page's code.
  Body?: ComponentType | undefined;
}

// The frame every page shares. Each page is prerendered into its own HTML file
// and hydrated with this same tree.
export default function Page({ route, content, Body }: Props) {
  return (
    <ContentContext value={content}>
      <a className="skip-link" href="#main">
        {content.words.skip}
      </a>
      <Dock route={route} />
      <main id="main" tabIndex={-1}>
        {Body &&
          (route.kind === "case-study" ? (
            <ErrorBoundary>
              <Body />
            </ErrorBoundary>
          ) : (
            <Body />
          ))}
      </main>
      <SiteFooter route={route} />
      <Backdrop />
      <InPageLinks />
    </ContentContext>
  );
}
