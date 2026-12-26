import type { ComponentType } from "react";
import Drawers from "@/components/home/Drawers";
import Interview from "@/components/home/Interview";
import Same from "@/components/home/Same";
import Section from "@/components/ui/Section";
import { useContent } from "@/useContent.ts";

// Under a job, a part of it as anyone would tell it.
const SCENES: Record<string, ComponentType> = { "MemorAIz S.r.l.": Interview, "Fruugle SIA": Same, "Jubilee Life Insurance Co. Ltd.": Drawers };

// The jobs, latest first, on a line that fills as they are read.
export default function Experience() {
  const { experience, sections, words } = useContent();
  return (
    <Section id="experience" title={sections[0]!.label} aside={words.asides.experience}>
      <div className="career">
        <span className="career__read" aria-hidden="true" />
        <ol className="roles">
          {experience.map((role, i) => {
            const Scene = SCENES[role.organization];
            return (
              <li key={role.organization} className="role">
                <div className="role__head">
                  <h3 className="role__title">{role.title}</h3>
                  <p className="role__org">{role.organization}</p>
                  <p className="meta">
                    {role.period}
                    <br />
                    {role.location}
                  </p>
                  <p className="aside">{words.asides.jobs[i]}</p>
                </div>
                <div className="role__body">
                  <p className="role__plain">{role.plain}</p>
                  <ul className="role__bullets">
                    {role.bullets.map((bullet) => (
                      <li key={bullet.slice(0, 48)}>{bullet}</li>
                    ))}
                  </ul>
                </div>
                {Scene && <Scene />}
              </li>
            );
          })}
        </ol>
      </div>
    </Section>
  );
}
