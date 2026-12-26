import { LuArrowUpRight } from "react-icons/lu";
import Line from "@/components/home/Line";
import ExternalLink from "@/components/ui/ExternalLink";
import { PERSON } from "@/content/site.ts";
import { useContent } from "@/useContent.ts";

// All of it in short, for the reader who has no time for all of it: the facts a
// recruiter screens on, and the resume, two sheets of paper that slide out, the
// one in the page's language on top. All of it is here and nowhere else.
export default function Brief() {
  const { locale, person, experience, words } = useContent();
  const other = locale === "en" ? "it" : "en";
  const { status, location, authorization, languages } = words.brief;
  return (
    <Line text={words.brief.line}>
      <dl className="facts">
        <div>
          <dt>{status}</dt>
          <dd>{person.status}</dd>
        </div>
        <div>
          <dt>{location}</dt>
          <dd>{person.location}</dd>
        </div>
        <div>
          <dt>{authorization}</dt>
          <dd>{person.workAuthorization}</dd>
        </div>
        <div>
          <dt>{languages}</dt>
          <dd>{person.languages.map(({ name, level }) => `${name} (${level})`).join(", ")}</dd>
        </div>
      </dl>
      <div className="sheets">
        {([locale, other] as const).map((language) => (
          <div key={language} className="sheet" data-rises>
            <ExternalLink className="sheet__page" href={PERSON.resumes[language]}>
              <span className="sheet__print" aria-hidden="true">
                <b>{PERSON.name}</b>
                {experience.map(({ organization }) => (
                  <i key={organization} />
                ))}
              </span>
              <span className="sheet__name">
                {words.resume} <small>{words.resumeIn[language]}</small>
                <LuArrowUpRight className="icon" aria-hidden="true" />
              </span>
            </ExternalLink>
          </div>
        ))}
      </div>
    </Line>
  );
}
