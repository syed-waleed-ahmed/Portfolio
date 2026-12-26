import { FaGithub } from "react-icons/fa";
import { LuArrowRight, LuExternalLink } from "react-icons/lu";
import Plate from "@/components/home/Plate";
import ExternalLink from "@/components/ui/ExternalLink";
import Section from "@/components/ui/Section";
import type { Project } from "@/content/projects.ts";
import { caseStudyPath } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

function ProjectLinks({ project }: { project: Project }) {
  const { locale, words } = useContent();
  const { caseStudy, source, demo, of } = words.work;
  return (
    <ul className="link-row">
      <li>
        <a className="button" href={caseStudyPath(project.slug, locale)}>
          {caseStudy}
          <span className="visually-hidden">: {project.title}</span>
          <LuArrowRight className="icon" aria-hidden="true" />
        </a>
      </li>
      {project.source.kind === "public" ? (
        <li>
          <ExternalLink href={project.source.repository}>
            <FaGithub className="icon" aria-hidden="true" />
            {source}
            <span className="visually-hidden">
              {" "}
              {of} {project.title}
            </span>
          </ExternalLink>
        </li>
      ) : (
        <li className="link-row__note">{project.source.note}</li>
      )}
      {project.demo && (
        <li>
          <ExternalLink href={project.demo}>
            <LuExternalLink className="icon" aria-hidden="true" />
            {demo}
            <span className="visually-hidden">
              {" "}
              {of} {project.title}
            </span>
          </ExternalLink>
        </li>
      )}
    </ul>
  );
}

// Every project has the same row: what it does in plain words, where to read on,
// what was measured, and its scene. The technical summary and the pipeline are
// on its case study.
export default function Work() {
  const { projects, words } = useContent();
  return (
    <Section id="work" title={words.work.title} aside={words.asides.work} intro={words.work.intro}>
      <ol className="projects">
        {projects.map((project, i) => (
          <li key={project.slug} className="project">
            <div className="project__text">
              <div className="project__head">
                <h3 className="project__title">{project.title}</h3>
                <p className="project__plain">{project.plain}</p>
                <p className="aside">{words.asides.projects[i]}</p>
                <ProjectLinks project={project} />
              </div>
              <p className="project__body">{project.evidence}</p>
            </div>
            <Plate slug={project.slug} />
          </li>
        ))}
      </ol>
    </Section>
  );
}
