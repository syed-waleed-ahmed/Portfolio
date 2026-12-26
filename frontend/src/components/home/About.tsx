import type { ReactNode } from "react";
import Cup from "@/components/home/Cup";
import Section from "@/components/ui/Section";
import { useContent } from "@/useContent.ts";

// The story is running text with links, so each language's page passes its own.
export default function About({ story }: { story: ReactNode }) {
  const { education, shownSkills, familiarSkills, sections, words } = useContent();
  return (
    <Section id="about" title={sections[2]!.label} aside={words.asides.about} beside={<Cup />}>
      <div className="about">
        <div className="prose">{story}</div>

        <div className="about__side">
          <h3 className="subhead">{words.about.education}</h3>
          <ol className="studies">
            {education.map((study) => (
              <li key={study.degree}>
                <p className="studies__degree">{study.degree}</p>
                <p>{study.institution}</p>
                <p className="meta">
                  {study.period}
                  {study.note && (
                    <>
                      <br />
                      {study.note}
                    </>
                  )}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="skills" aria-labelledby="skills-title">
        <h3 id="skills-title" className="subhead">
          {words.about.skills}
        </h3>
        <p className="skills__intro">{words.about.skillsIntro}</p>
        <dl className="skills__groups">
          {shownSkills.map((group) => (
            <div key={group.name} className="skills__group">
              <dt>{group.name}</dt>
              <dd>
                <ul className="tags">
                  {group.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
                <p className="meta">{group.shownIn}</p>
              </dd>
            </div>
          ))}
          <div className="skills__group">
            <dt>{words.about.familiar}</dt>
            <dd>
              <ul className="tags">
                {familiarSkills.map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
              <p className="aside">{words.asides.familiar}</p>
            </dd>
          </div>
        </dl>
      </div>
    </Section>
  );
}
