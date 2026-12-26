import { LuBot, LuCookie, LuInbox, LuLanguages, LuMail, LuShieldCheck, LuTimer } from "react-icons/lu";
import { PERSON } from "@/content/site.ts";
import { useContent } from "@/useContent.ts";

// The popover's id, for the button in the form that opens it.
export const PRIVACY_NOTE = "privacy-note";

// What happens to a message, one click from where it is written. A native
// popover opens and closes without the script, so it works before hydration;
// Escape and a click outside close it. Keep the text in step with the Worker:
// docs/architecture.md, Visitor data.
export default function PrivacyNote() {
  const words = useContent().words.privacy;
  return (
    <div id={PRIVACY_NOTE} className="privacy-note" popover="auto" role="dialog" aria-labelledby={`${PRIVACY_NOTE}-title`}>
      <h3 id={`${PRIVACY_NOTE}-title`} className="privacy-note__title">
        <LuShieldCheck className="icon" aria-hidden="true" />
        {words.title}
      </h3>
      <ul className="privacy-note__list">
        <li>
          <LuInbox className="icon" aria-hidden="true" />
          <span>{words.inbox}</span>
        </li>
        <li>
          <LuTimer className="icon" aria-hidden="true" />
          <span>{words.limit}</span>
        </li>
        <li>
          <LuBot className="icon" aria-hidden="true" />
          <span>{words.check}</span>
        </li>
        <li>
          <LuCookie className="icon" aria-hidden="true" />
          <span>{words.cookies}</span>
        </li>
        <li>
          <LuLanguages className="icon" aria-hidden="true" />
          <span>{words.language}</span>
        </li>
        <li>
          <LuMail className="icon" aria-hidden="true" />
          <span>
            {words.delete} <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>.
          </span>
        </li>
      </ul>
      <button type="button" className="button button--quiet button--compact" popoverTarget={PRIVACY_NOTE} popoverTargetAction="hide">
        {words.close}
      </button>
    </div>
  );
}
