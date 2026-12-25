import { useEffect, useRef, useState, type FormEvent } from "react";
import { FaGithub, FaLinkedinIn } from "react-icons/fa";
import { LuBot, LuCircleAlert, LuCircleCheck, LuCookie, LuInbox, LuMail, LuShieldCheck, LuTimer, LuTriangleAlert } from "react-icons/lu";
import { useTurnstile } from "@/components/home/useTurnstile";
import ExternalLink from "@/components/ui/ExternalLink";
import Section from "@/components/ui/Section";
import { PERSON } from "@/content/site.ts";
import {
  CONTACT_ENDPOINT,
  contactErrors,
  FIELDS,
  HONEYPOT,
  TURNSTILE_FIELD,
  type ContactResponse,
  type FieldErrors,
  type FieldName,
} from "@/shared/contact.ts";

// The fields hold their own text and are read where it is needed. They can be
// filled before the script loads, and a browser puts text back after a reload
// or the Back button without an event, so a copy in state would miss it and
// then overwrite it.
const valuesOf = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>;
const lengthOf = (form: HTMLFormElement) => valuesOf(form).message!.length;

// The API answers within a few seconds; past this the form says it is still
// working, and past the timeout it gives up and points at email.
const SLOW_NOTICE_MS = 5000;
const TIMEOUT_MS = 20000;

const PRIVACY_NOTE = "privacy-note";

type Status = "idle" | "sending" | "sent" | "warning" | "error";

// Why a send went no further than the check that a person is sending it.
const CHECK_PROBLEMS = {
  interaction: { status: "error", feedback: "Complete the check above the button, then send again." },
  pending: { status: "warning", feedback: "The check that a person, not a bot, is sending this has not finished. Send again in a moment." },
  unavailable: { status: "warning", feedback: "The check that a person, not a bot, is sending this could not load." },
} as const;

export default function Contact() {
  const [count, setCount] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [feedback, setFeedback] = useState("");
  const [slow, setSlow] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const checkRef = useRef<HTMLDivElement>(null);
  const turnstile = useTurnstile(formRef, checkRef);
  const sending = status === "sending";

  useEffect(() => {
    const form = formRef.current!;
    // Before the script loads the browser validates natively (required,
    // email, length caps); once it has, the form shows its own messages.
    form.noValidate = true;
    // A browser can put text back after this, but not after pageshow.
    const recount = () => setCount(lengthOf(form));
    recount();
    window.addEventListener("pageshow", recount);
    return () => window.removeEventListener("pageshow", recount);
  }, []);

  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => setSlow(true), SLOW_NOTICE_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [sending]);

  // Not onChange: React holds that back when a field returns to the last text
  // React saw in it, as it does when text the browser put back is deleted or
  // the message just sent is pasted again.
  const onInput = (event: FormEvent<HTMLFormElement>) => {
    const { name } = event.target as HTMLInputElement;
    setCount(lengthOf(event.currentTarget));
    if (errors[name as FieldName]) setErrors((previous) => ({ ...previous, [name]: undefined }));
    if (!sending) setStatus("idle");
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // The button is aria-disabled, not disabled, while sending, so Enter in a
    // field could submit twice.
    if (sending) return;
    const form = event.currentTarget;
    const values = valuesOf(form);

    // The same rules the API applies, from the same module. Every error shows
    // at once, and focus goes to the first, whose error is its description.
    const { errors: nextErrors } = contactErrors(values);
    setErrors(nextErrors);
    const first = FIELDS.find(({ name }) => nextErrors[name]);
    if (first) {
      (form.elements.namedItem(first.name) as HTMLElement).focus();
      return;
    }

    setStatus("sending");
    setFeedback("");
    const check = await turnstile.check();
    if (!("token" in check)) {
      const problem = CHECK_PROBLEMS[check.problem];
      setStatus(problem.status);
      setFeedback(problem.feedback);
      return;
    }
    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, [TURNSTILE_FIELD]: check.token }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // A platform error page is HTML, not JSON: treat it as a plain failure.
      const data = (await response.json().catch(() => null)) as ContactResponse | null;
      if (response.ok && data?.ok) {
        form.reset();
        setCount(0);
        setStatus("sent");
        setFeedback("Thanks, your message is on its way. I will reply by email.");
        return;
      }
      if (response.status === 400 && data && !data.ok) {
        // The one failure the visitor can correct.
        setStatus("error");
        setFeedback(data.error);
        if (data.field) setErrors({ [data.field]: data.error });
        return;
      }
      setStatus("warning");
      setFeedback(
        response.status === 429
          ? "Too many messages from this network. Please try again in 15 minutes."
          : response.status === 403 && data && !data.ok
            ? data.error
            : "The message could not be sent right now."
      );
    } catch (error) {
      setStatus("warning");
      setFeedback(
        error instanceof DOMException && error.name === "TimeoutError"
          ? "The server took too long to answer."
          : "The server could not be reached. Check your connection and try again."
      );
    } finally {
      // A token is good for one check, so the next send needs a new one.
      turnstile.renew();
    }
  };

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

        {/* method and action keep a send before the script loads on this
            site, as a POST: the API answers a plain form post with a page of
            its own, which says the form needs JavaScript and gives the address. */}
        <form ref={formRef} className="contact-form" method="post" action={CONTACT_ENDPOINT} onInput={onInput} onSubmit={onSubmit}>
          <p className="meta">
            All fields are required. <LuShieldCheck className="icon" aria-hidden="true" />{" "}
            <button type="button" className="link-button" popoverTarget={PRIVACY_NOTE}>
              Privacy
            </button>
          </p>

          {/* What happens to a message, one click from where it is written.
              A native popover opens and closes without the script, so it works
              before hydration; Escape and a click outside close it. Keep the
              text in step with the Worker: docs/architecture.md, Visitor data. */}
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

          {/* A trap for bots that fill every input: off screen, out of the
              tab order and hidden from assistive technology. */}
          <div className="honeypot" aria-hidden="true">
            <label htmlFor={HONEYPOT}>Website</label>
            <input id={HONEYPOT} name={HONEYPOT} type="text" tabIndex={-1} autoComplete="off" />
          </div>

          {FIELDS.map(({ name, label, max }) => {
            const error = errors[name];
            // Only the message is long enough to need a visible limit. The
            // count is the code units maxLength and the API both measure.
            const counted = name === "message";
            const describedBy = [counted && `${name}-count`, error && `${name}-error`].filter(Boolean).join(" ");
            const shared = {
              id: name,
              name,
              className: "field__control",
              // Read-only while sending: an edit then would never be sent.
              readOnly: sending,
              required: true,
              maxLength: max,
              "aria-invalid": error ? true : undefined,
              "aria-describedby": describedBy || undefined,
            };
            return (
              <div key={name} className={`field field--${name}`}>
                <label className="field__label" htmlFor={name}>
                  {label}
                </label>
                {name === "message" ? (
                  <textarea {...shared} rows={6} />
                ) : (
                  <input {...shared} type={name === "email" ? "email" : "text"} autoComplete={name === "subject" ? "off" : name} />
                )}
                {counted && (
                  <p id={`${name}-count`} className="meta field__count">
                    {count.toLocaleString("en-US")} / {max.toLocaleString("en-US")} characters
                  </p>
                )}
                {error && (
                  <p id={`${name}-error`} className="field__error">
                    <LuCircleAlert className="icon" aria-hidden="true" />
                    {error}
                  </p>
                )}
              </div>
            );
          })}

          <div className="contact-form__footer">
            {/* Turnstile draws its widget here once the form is near the
                screen. Without the script there is no widget, and the API
                answers a plain form post with a page that says so. */}
            <div ref={checkRef} className="contact-form__check" />
            <button type="submit" className="button" aria-disabled={sending || undefined}>
              {sending ? "Sending..." : "Send message"}
            </button>
            {/* Always present, so screen readers are listening before it changes. */}
            <div className="contact-form__status" aria-live="polite">
              {sending && slow && <p className="form-feedback">Still sending...</p>}
              {status === "sent" && (
                <p className="form-feedback form-feedback--success">
                  <LuCircleCheck className="icon" aria-hidden="true" />
                  {feedback}
                </p>
              )}
              {(status === "warning" || status === "error") && (
                <p className={`form-feedback form-feedback--${status}`}>
                  {status === "warning" ? <LuTriangleAlert className="icon" aria-hidden="true" /> : <LuCircleAlert className="icon" aria-hidden="true" />}
                  <span>
                    {feedback} You can also email me at <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>.
                  </span>
                </p>
              )}
            </div>
          </div>
        </form>
      </div>
    </Section>
  );
}
