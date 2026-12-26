import type { ReactNode } from "react";
import { FaGithub } from "react-icons/fa";
import { LuExternalLink } from "react-icons/lu";
import Figure, { Demo } from "@/components/case-study/Figure";
import Plate from "@/components/home/Plate";
import Shown, { type Shows } from "@/components/home/Shown";
import Caret from "@/components/ui/Caret";
import ExternalLink from "@/components/ui/ExternalLink";
import Pipeline from "@/components/ui/Pipeline";
import Section from "@/components/ui/Section";
import type { Project } from "@/content/projects.ts";
import { PERSON } from "@/content/site.ts";
import { useContent } from "@/useContent.ts";

// A thing said twice: for anyone, and folded under it for whoever builds such
// things. The fold is what the page can be read without.
interface Told {
  plain: ReactNode;
  deep: ReactNode;
}

interface Props {
  project: Project;
  // What the author did, said plainly.
  role: string;
  // The whole page in four sentences that need no trade: what was wrong, what
  // this does about it, what came of it, and the catch.
  glance: Record<"problem" | "does" | "result" | "catch", string>;
  // The film's steps, in its order and in words: they are its text equivalent.
  steps: string[];
  // What is seen in the film, and what it does not show.
  shows: ReactNode;
  how: Told;
  // Every figure with its caveat in the same sentence.
  results: Told;
  limits: ReactNode;
  // One thing the project does, played with the scroll once it has been explained.
  scene: ReactNode;
  // And one before that, where the problem itself needs showing.
  opening?: ReactNode;
}

function Deep({ children }: { children: ReactNode }) {
  const { fold, foldAside } = useContent().words.study;
  return (
    <details className="deep">
      <summary>
        {fold}
        <span className="aside">{foldAside}</span>
      </summary>
      <div className="told">{children}</div>
    </details>
  );
}

// The page every project has, in one order: what it is, how to use it, how it
// works, what came out and what it cannot do. Each part can be read by somebody
// who has never written a line of code; what is under the hood is folded into
// the part it belongs to, and the rest is on GitHub. The dock leads to the parts.
export default function CaseStudy({ project: { slug }, role, glance, steps, shows, how, results, limits, scene, opening }: Props) {
  const { projects, words } = useContent();
  const { study } = words;
  const index = projects.findIndex((other) => other.slug === slug);
  const project = projects[index]!;
  const { source, demo } = project;
  const live = demo && (
    <li>
      <ExternalLink href={demo}>
        <LuExternalLink className="icon" aria-hidden="true" />
        {words.work.demo}
      </ExternalLink>
    </li>
  );
  const code =
    source.kind === "public" ? (
      <li>
        <ExternalLink href={source.repository}>
          <FaGithub className="icon" aria-hidden="true" />
          {words.work.source}
        </ExternalLink>
      </li>
    ) : (
      <li className="link-row__note">{source.note}</li>
    );

  return (
    <article className="case" aria-labelledby="case-title">
      <header className="case__header">
        <div className="container case__header-inner">
          <p className="meta">
            {PERSON.name} · {project.context} · {project.period}
          </p>
          {/* The space is not drawn (the heading is a grid), but it keeps the
              title and subtitle two words apart in the heading's text. */}
          <h1 id="case-title" className="case__title">
            <span>
              {project.title}
              <Caret />
            </span>{" "}
            <span className="case__subtitle">{project.subtitle}</span>
          </h1>
          <p className="aside">{words.asides.projects[index]}</p>
          <p className="case__plain">{project.plain}</p>
          <Plate slug={slug} />
          <dl className="case__facts">
            <div>
              <dt>{study.role}</dt>
              <dd>{role}</dd>
            </div>
            <div>
              <dt>{study.stack}</dt>
              {/* A slash stays with the name before it. */}
              <dd>{project.stack.join(", ").replaceAll(" / ", "\u00a0/ ")}</dd>
            </div>
            <div>
              <dt>{study.links}</dt>
              <dd>
                <ul className="link-row">
                  {code}
                  {live}
                </ul>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      {/* The project at a glance, as a thing everyone has seen. */}
      <Shown name={slug as Shows} turns />

      <Section id="at-a-glance" title={study.glance} aside={study.asides.glance}>
        <dl className="glance">
          {(["problem", "does", "result", "catch"] as const).map((part) => (
            <div key={part}>
              <dt>{study.parts[part]}</dt>
              <dd>{glance[part]}</dd>
            </div>
          ))}
        </dl>
      </Section>
      {opening}

      {/* The projects' READMEs link here as #demo. */}
      <Section id="demo" title={study.use} aside={study.asides.use}>
        <Figure caption={shows}>
          <Demo name={slug} label={study.film(project.title)} />
        </Figure>
        <ol className="use">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {demo && <ul className="link-row">{live}</ul>}
      </Section>

      <Section id="how" title={study.how} aside={study.asides.how}>
        <div className="told">{how.plain}</div>
        <Deep>
          <p>{project.summary}</p>
          <Pipeline steps={project.pipeline} label={study.pipeline(project.title)} />
          {how.deep}
        </Deep>
      </Section>
      {scene}

      <Section id="results" title={study.results} aside={study.asides.results}>
        <div className="told">{results.plain}</div>
        <Deep>{results.deep}</Deep>
      </Section>

      <Section id="limits" title={study.limits} aside={study.asides.limits}>
        <div className="told">
          {limits}
          <p className="callout">
            {source.kind === "public" ? (
              <>
                {study.rest.public} <ExternalLink href={source.repository}>{words.work.source}</ExternalLink>
              </>
            ) : (
              <>
                {study.rest.private} <a href={`mailto:${PERSON.email}`}>{study.rest.ask}</a>
              </>
            )}
          </p>
        </div>
      </Section>
    </article>
  );
}
