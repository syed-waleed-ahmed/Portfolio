import Section from "@/components/ui/Section";
import { useContent } from "@/useContent.ts";

// The jobs, latest first, on a line that fills as they are read.
export default function Experience() {
  const { experience, sections } = useContent();
  return (
    <Section id="experience" title={sections[0]!.label}>
      <ol className="roles">
        {experience.map((role) => (
          <li key={role.organization} className="role">
            <div className="role__head">
              <h3 className="role__title">{role.title}</h3>
              <p className="role__org">{role.organization}</p>
              <p className="meta">
                {role.period}
                <br />
                {role.location}
              </p>
            </div>
            <div className="role__body">
              <p className="role__plain">{role.plain}</p>
              <ul className="role__bullets">
                {role.bullets.map((bullet) => (
                  <li key={bullet.slice(0, 48)}>{bullet}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
