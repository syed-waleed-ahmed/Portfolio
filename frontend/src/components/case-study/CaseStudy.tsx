import type { ReactNode } from "react";
import { FaGithub } from "react-icons/fa";
import { LuArrowLeft, LuArrowRight, LuExternalLink } from "react-icons/lu";
import ExternalLink from "@/components/ui/ExternalLink";
import Plate from "@/components/home/Plate";
import Pipeline from "@/components/ui/Pipeline";
import type { Project } from "@/content/projects.ts";
import { PERSON } from "@/content/site.ts";
import { caseStudyPath, homePath } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

export interface CaseSection {
  id: string;
  title: string;
  content: ReactNode;
}

interface Props {
  project: Project;
  // The figures a reader should leave with, each stated with its caveat.
  glance: { label: string; value: string }[];
  // What the author did, said plainly.
  role: string;
  sections: CaseSection[];
}

// The layout every case study shares: a header with the facts a reviewer
// checks first, a contents list, then the sections. The order of sections is
// the case study's own, but each has a problem, the architecture, decisions,
// evaluation and limitations.
//
// The contents list is rendered twice and shown once: beside the article and
// in view on a desktop, and folded into a disclosure above it on a narrower
// screen, where a page this long otherwise has no way to its later sections.
export default function CaseStudy({ project: { slug }, glance, role, sections }: Props) {
  const { locale, projects, words } = useContent();
  const { study } = words;
  // The studies form a ring, so every page ends with one link each way and a
  // reader can go through all of them without returning to the home page.
  const index = projects.findIndex((other) => other.slug === slug);
  const project = projects[index]!;
  const previous = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];

  const contents = (
    <ol>
      {[{ id: "at-a-glance", title: study.glance }, ...sections].map((section) => (
        <li key={section.id}>
          <a href={`#${section.id}`}>{section.title}</a>
        </li>
      ))}
    </ol>
  );

  return (
    <article className="case" aria-labelledby="case-title">
      <header className="case__header">
        <div className="container case__header-inner">
          <p className="case__crumb">
            <a href={`${homePath(locale)}#work`}>
              <LuArrowLeft className="icon" aria-hidden="true" />
              {study.back}
            </a>
            <a href={homePath(locale)}>{PERSON.name}</a>
          </p>
          <p className="meta">
            {project.context} · {project.period}
          </p>
          {/* The space is not drawn (the heading is a grid), but it keeps the
              title and subtitle two words apart in the heading's text. */}
          <h1 id="case-title" className="case__title">
            {project.title} <span className="case__subtitle">{project.subtitle}</span>
          </h1>
          <p className="case__summary">{project.summary}</p>
          <Plate slug={project.slug} />
          <Pipeline steps={project.pipeline} label={study.pipeline(project.title)} />

          <dl className="case__facts">
            <div>
              <dt>{study.role}</dt>
              <dd>{role}</dd>
            </div>
            <div>
              <dt>{study.stack}</dt>
              <dd>{project.stack.join(", ")}</dd>
            </div>
            <div>
              <dt>{study.links}</dt>
              <dd>
                <ul className="link-row">
                  {project.source.kind === "public" ? (
                    <li>
                      <ExternalLink href={project.source.repository}>
                        <FaGithub className="icon" aria-hidden="true" />
                        {words.work.source}
                      </ExternalLink>
                    </li>
                  ) : (
                    <li className="link-row__note">{project.source.note}</li>
                  )}
                  {project.demo && (
                    <li>
                      <ExternalLink href={project.demo}>
                        <LuExternalLink className="icon" aria-hidden="true" />
                        {words.work.demo}
                      </ExternalLink>
                    </li>
                  )}
                </ul>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="container case__layout">
        <nav className="case__toc" aria-label={study.contents}>
          <p className="meta">{study.contents}</p>
          {contents}
        </nav>

        {/* Opens and closes without the script; with it, choosing a section
            folds the list away again. */}
        <nav className="case__jump" aria-label={study.contents}>
          <details
            onClick={(event) => {
              if (event.target instanceof HTMLAnchorElement) event.currentTarget.removeAttribute("open");
            }}
          >
            <summary>{study.contents}</summary>
            {contents}
          </details>
        </nav>

        <div className="case__body">
          <section id="at-a-glance" className="case__section" aria-labelledby="at-a-glance-title" tabIndex={-1}>
            <h2 id="at-a-glance-title">{study.glance}</h2>
            <dl className="glance">
              {glance.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {sections.map((section) => (
            <section key={section.id} id={section.id} className="case__section" aria-labelledby={`${section.id}-title`} tabIndex={-1}>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.content}
            </section>
          ))}
        </div>
      </div>

      {previous && next && next.slug !== project.slug && (
        <nav className="case__next container" data-turn aria-label={study.others}>
          <p className="aside">{words.asides.others}</p>
          <p>
            <span className="meta">
              <LuArrowLeft className="icon" aria-hidden="true" /> {study.previous}
            </span>
            <a href={caseStudyPath(previous.slug, locale)} rel="prev">
              {previous.title}: {previous.subtitle}
            </a>
          </p>
          <p>
            <span className="meta">
              {study.next} <LuArrowRight className="icon" aria-hidden="true" />
            </span>
            <a href={caseStudyPath(next.slug, locale)} rel="next">
              {next.title}: {next.subtitle}
            </a>
          </p>
        </nav>
      )}
    </article>
  );
}
