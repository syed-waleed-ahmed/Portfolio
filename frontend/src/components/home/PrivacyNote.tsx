import { LuBot, LuCookie, LuInbox, LuMail, LuShieldCheck, LuTimer } from "react-icons/lu";
import { PERSON } from "@/content/site.ts";

// The popover's id, for the button in the form that opens it.
export const PRIVACY_NOTE = "privacy-note";

// What happens to a message, one click from where it is written. A native
// popover opens and closes without the script, so it works before hydration;
// Escape and a click outside close it. Keep the text in step with the Worker:
// docs/architecture.md, Visitor data.
export default function PrivacyNote() {
  return (
    <div id={PRIVACY_NOTE} className="privacy-note" popover="auto" role="dialog" aria-labelledby={`${PRIVACY_NOTE}-title`}>
      <h3 id={`${PRIVACY_NOTE}-title`} className="privacy-note__title">
        <LuShieldCheck className="icon" aria-hidden="true" />
        Your message stays private
      </h3>
      <ul className="privacy-note__list">
        <li>
          <LuInbox className="icon" aria-hidden="true" />
          <span>It goes to my inbox through Resend, an email delivery service. This site keeps no copy.</span>
        </li>
        <li>
          <LuTimer className="icon" aria-hidden="true" />
          <span>To prevent abuse, the site notes when your network sends a message and forgets that after 15 minutes.</span>
        </li>
        <li>
          <LuBot className="icon" aria-hidden="true" />
          <span>
            Cloudflare Turnstile checks that a person, not a bot, is sending the form, from signals such as your IP address and browser. It reads
            nothing you type.
          </span>
        </li>
        <li>
          <LuCookie className="icon" aria-hidden="true" />
          <span>This site sets no cookies and does no tracking across sites. Cloudflare Web Analytics counts page views without identifying you.</span>
        </li>
        <li>
          <LuMail className="icon" aria-hidden="true" />
          <span>
            To have a message deleted, email <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>.
          </span>
        </li>
      </ul>
      <button type="button" className="button button--quiet button--compact" popoverTarget={PRIVACY_NOTE} popoverTargetAction="hide">
        Got it
      </button>
    </div>
  );
}
