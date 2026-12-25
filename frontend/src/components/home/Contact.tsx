import { FaGithub, FaLinkedinIn } from "react-icons/fa";
import { LuMail } from "react-icons/lu";
import ContactForm from "@/components/home/ContactForm";
import ExternalLink from "@/components/ui/ExternalLink";
import Section from "@/components/ui/Section";
import { PERSON } from "@/content/site.ts";

export default function Contact() {
  return (
    <Section id="contact" title="Contact" intro="For a role, a question about a project, or a collaboration. I reply to every message.">
      <div className="contact">
        <div className="contact__channels">
          <p className="contact__lead">The quickest way to reach me is email.</p>
          <ul className="channels">
            <li>
              <a href={`mailto:${PERSON.email}`}>
                <LuMail className="icon" aria-hidden="true" />
                {PERSON.email}
              </a>
            </li>
            <li>
              <ExternalLink href={PERSON.links.linkedin} rel="me">
                <FaLinkedinIn className="icon" aria-hidden="true" />
                LinkedIn
              </ExternalLink>
            </li>
            <li>
              <ExternalLink href={PERSON.links.github} rel="me">
                <FaGithub className="icon" aria-hidden="true" />
                GitHub
              </ExternalLink>
            </li>
          </ul>
        </div>

        <ContactForm />
      </div>
    </Section>
  );
}
