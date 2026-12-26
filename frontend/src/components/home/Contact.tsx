import type { IconType } from "react-icons";
import { FaGithub, FaLinkedinIn } from "react-icons/fa";
import { LuMail } from "react-icons/lu";
import ContactForm from "@/components/home/ContactForm";
import Line from "@/components/home/Line";
import ExternalLink from "@/components/ui/ExternalLink";
import Section from "@/components/ui/Section";
import { PERSON } from "@/content/site.ts";
import { useContent } from "@/useContent.ts";

function Way({ Icon, name, says, address }: { Icon: IconType; name: string; says: string; address?: string }) {
  return (
    <>
      <span className="way__name">{name}</span> <Icon className="way__icon" aria-hidden="true" />
      <span className="way__says">
        {says}
        {address && (
          <span className="way__address">
            {address.split("@")[0]}@<wbr />
            {address.split("@")[1]}
          </span>
        )}
      </span>
    </>
  );
}

// The caret says first that it is the visitor's turn (Line.tsx), so the form
// comes first, and the other ways to me stand beside it, as tall as it is.
export default function Contact() {
  const { sections, words } = useContent();
  const { intro, email, linkedin, github } = words.contact;
  return (
    <Section id="contact" title={sections[3]!.label} aside={words.asides.contact} intro={intro} opens={<Line text={words.turn} />}>
      <div className="contact">
        <ContactForm />

        <ul className="ways">
          <li>
            <a className="way" href={`mailto:${PERSON.email}`}>
              <Way Icon={LuMail} name="Email" says={email} address={PERSON.email} />
            </a>
          </li>
          <li>
            <ExternalLink className="way" href={PERSON.links.linkedin} rel="me">
              <Way Icon={FaLinkedinIn} name="LinkedIn" says={linkedin} />
            </ExternalLink>
          </li>
          <li>
            <ExternalLink className="way" href={PERSON.links.github} rel="me">
              <Way Icon={FaGithub} name="GitHub" says={github} />
            </ExternalLink>
          </li>
        </ul>
      </div>
    </Section>
  );
}
