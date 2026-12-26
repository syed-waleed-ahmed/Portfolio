import type { ReactNode } from "react";
import About from "@/components/home/About";
import Brief from "@/components/home/Brief";
import Captcha from "@/components/home/Captcha";
import Contact from "@/components/home/Contact";
import Experience from "@/components/home/Experience";
import Guess from "@/components/home/Guess";
import Hero from "@/components/home/Hero";
import Line from "@/components/home/Line";
import Shown from "@/components/home/Shown";
import Work from "@/components/home/Work";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import { useContent } from "@/useContent.ts";

// The order here is the order of SECTIONS in content/site.ts, which the dock
// reads; the browser suite checks the two agree. After each section there is one
// scene of the trade that anyone will know from somewhere, and never two. What
// belongs to a project is on its case study, and what belongs to a job is under
// that job. pages/ holds the page of each language.
export default function Home({ story }: { story: ReactNode }) {
  const { turn } = useContent().words;
  return (
    <>
      <Hero />
      <ErrorBoundary>
        <Guess />
      </ErrorBoundary>
      <ErrorBoundary>
        <Experience />
        <Shown name="dominoes" turns />
      </ErrorBoundary>
      <ErrorBoundary>
        <Work />
        <Shown name="duck" turns />
      </ErrorBoundary>
      <ErrorBoundary>
        <Brief />
        <Shown name="pisa" />
      </ErrorBoundary>
      <ErrorBoundary>
        <About story={story} />
        <Captcha />
        <Line text={turn} />
      </ErrorBoundary>
      <ErrorBoundary>
        <Contact />
      </ErrorBoundary>
    </>
  );
}
