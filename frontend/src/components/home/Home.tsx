import type { ReactNode } from "react";
import Act from "@/components/home/Act";
import About from "@/components/home/About";
import Brief from "@/components/home/Brief";
import Contact from "@/components/home/Contact";
import Experience from "@/components/home/Experience";
import Hero from "@/components/home/Hero";
import Line from "@/components/home/Line";
import Work from "@/components/home/Work";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import { useContent } from "@/useContent.ts";

// The order here is the order of SECTIONS in content/site.ts, which the dock
// reads; the browser suite checks the two agree. Between two sections the caret
// has something to say. pages/ holds the page of each language.
export default function Home({ story }: { story: ReactNode }) {
  const { works, turn } = useContent().words;
  return (
    <>
      <Hero />
      <ErrorBoundary>
        <Act />
      </ErrorBoundary>
      <ErrorBoundary>
        <Experience />
        <Line text={works} />
      </ErrorBoundary>
      <ErrorBoundary>
        <Work />
      </ErrorBoundary>
      <ErrorBoundary>
        <Brief />
      </ErrorBoundary>
      <ErrorBoundary>
        <About story={story} />
        <Line text={turn} />
      </ErrorBoundary>
      <ErrorBoundary>
        <Contact />
      </ErrorBoundary>
    </>
  );
}
