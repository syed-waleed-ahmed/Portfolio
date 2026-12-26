import Caret from "@/components/ui/Caret";
import CodeWall from "@/components/ui/CodeWall";
import { caseStudyPath, homePath } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

export default function NotFoundPage() {
  const { locale, projects, words } = useContent();
  const { title, before, home, after } = words.missing;
  return (
    <>
      <CodeWall {...words.missing.wall} comment={words.asides.missing} />
      <section className="container standalone" aria-labelledby="not-found-title">
        <h1 id="not-found-title" className="standalone__title">
          {title}
          <Caret />
        </h1>
        <p>
          {before} <a href={homePath(locale)}>{home}</a>
          {after}
        </p>
        <ul className="standalone__list">
          {projects.map((project) => (
            <li key={project.slug}>
              <a href={caseStudyPath(project.slug, locale)}>{project.title}</a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
