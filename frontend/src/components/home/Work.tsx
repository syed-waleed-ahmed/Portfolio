import { FaGithub } from "react-icons/fa";
import { LuExternalLink } from "react-icons/lu";
import Plate from "@/components/home/Plate";
import ExternalLink from "@/components/ui/ExternalLink";
import Section from "@/components/ui/Section";
import type { Project } from "@/content/projects.ts";
import { caseStudyPath } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

function ProjectLinks({ project }: { project: Project }) {
  const { source, demo, of } = useContent().words.work;
  return (
    <ul className="link-row">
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

// Every project has the same row: what it does in plain words, where it is to be
// seen, what was measured, and its scene. The technical summary and the pipeline
// are on its case study, where its name leads and, while it is read, the dock
// (layout/Onward.tsx).
export default function Work() {
  const { locale, projects, words } = useContent();
  return (
    <Section id="work" title={words.work.title} aside={words.asides.work} intro={words.work.intro}>
      <ol className="projects">
        {projects.map((project, i) => (
          <li key={project.slug} className="project">
            <div className="project__text">
              <div className="project__head">
                <h3 className="project__title">
                  <a href={caseStudyPath(project.slug, locale)}>{project.title}</a>
                </h3>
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
