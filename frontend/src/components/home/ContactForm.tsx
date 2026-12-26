import { useEffect, useRef, useState, type FormEvent } from "react";
import { LuCircleAlert, LuCircleCheck, LuShieldCheck, LuTriangleAlert } from "react-icons/lu";
import PrivacyNote, { PRIVACY_NOTE } from "@/components/home/PrivacyNote";
import { useTurnstile } from "@/components/home/useTurnstile.ts";
import type { Content } from "@/content/en.ts";
import { PERSON } from "@/content/site.ts";
import { lessMotion } from "@/later.ts";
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
import { useContent } from "@/useContent.ts";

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
// How long the news that a message is sent waits for its letters to fly.
const FAREWELL_MS = 400;

// How a send ended and what the form says about it. An error is one the
// visitor can correct, a warning is not.
interface Outcome {
  status: "sent" | "warning" | "error";
  feedback: string;
  field?: FieldName | undefined;
}

type State = { status: "idle" | "sending" } | Outcome;

const IDLE: State = { status: "idle" };

type Words = Content["words"]["form"];

// Why a send went no further than the check that a person is sending it. The
// visitor can finish the first; the others are not theirs to correct.
const CHECK_STATUS = { interaction: "error", pending: "warning", unavailable: "warning" } as const;

async function send(values: Record<string, string>, token: string, words: Words): Promise<Outcome> {
  try {
    const response = await fetch(CONTACT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, [TURNSTILE_FIELD]: token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // A platform error page is HTML, not JSON: treat it as a plain failure.
    const data = (await response.json().catch(() => null)) as ContactResponse | null;
    if (data?.ok) {
      if (response.ok) return { status: "sent", feedback: words.sent };
    } else if (data) {
      if (response.status === 400) return { status: "error", feedback: words.refusedField ?? data.error, field: data.field };
      if (response.status === 403) return { status: "warning", feedback: words.refusedCheck ?? data.error };
    }
    return {
      status: "warning",
      feedback: response.status === 429 ? words.limited : words.failed,
    };
  } catch (error) {
    return {
      status: "warning",
      feedback: error instanceof DOMException && error.name === "TimeoutError" ? words.timeout : words.unreachable,
    };
  }
}

// The letters of a sent message leave the box (depart.ts), before it is emptied.
// They are only a picture of it: where they fail, or are not there soon, the
// form goes on without them.
async function farewell(form: HTMLFormElement, flight: Promise<typeof import("@/components/home/depart.ts") | null>) {
  const late = new Promise<null>((resolve) => setTimeout(resolve, FAREWELL_MS, null));
  try {
    (await Promise.race([flight, late]))?.depart(form.elements.namedItem("message") as HTMLTextAreaElement);
  } catch {
    // Nobody sees them go. The message is sent all the same.
  }
}

const [mailbox, host] = PERSON.email.split("@");

export default function ContactForm() {
  const words = useContent().words.form;
  const [count, setCount] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [state, setState] = useState(IDLE);
  const [slow, setSlow] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const checkRef = useRef<HTMLDivElement>(null);
  const turnstile = useTurnstile(formRef, checkRef);
  const sending = state.status === "sending";
  const ProblemIcon = state.status === "warning" ? LuTriangleAlert : LuCircleAlert;

  useEffect(() => {
    const form = formRef.current!;
    // Before the script loads the browser validates natively (required,
    // email, length caps); once it has, the form shows its own messages.
    form.noValidate = true;
    // A browser can put text back after this, but not after pageshow.
    const recount = () => setCount(lengthOf(form));
    recount();
    addEventListener("pageshow", recount);
    return () => removeEventListener("pageshow", recount);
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
    if (!sending) setState(IDLE);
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
    const { errors: nextErrors } = contactErrors(values, words.errors);
    setErrors(nextErrors);
    const first = FIELDS.find(({ name }) => nextErrors[name]);
    if (first) {
      (form.elements.namedItem(first.name) as HTMLElement).focus();
      return;
    }

    setState({ status: "sending" });
    const check = await turnstile.check();
    if (!("token" in check)) {
      setState({ status: CHECK_STATUS[check.problem], feedback: words[check.problem] });
      return;
    }
    // How a sent message leaves, loaded while it is being sent.
    const flight = lessMotion() ? null : import("@/components/home/depart.ts").catch(() => null);
    const outcome = await send(values, check.token, words);
    if (outcome.status === "sent") {
      if (flight) await farewell(form, flight);
      form.reset();
      setCount(0);
    }
    if (outcome.field) setErrors({ [outcome.field]: words.errors.refused });
    setState(outcome);
    // A token is good for one check, so the next send needs a new one.
    turnstile.renew();
  };

  return (
    // method and action keep a send before the script loads on this site, as a
    // POST: the API answers a plain form post with a page of its own, which
    // says the form needs JavaScript and gives the address.
    <form ref={formRef} className="contact-form" method="post" action={CONTACT_ENDPOINT} onInput={onInput} onSubmit={onSubmit}>
      <p className="meta">
        {words.required} <LuShieldCheck className="icon" aria-hidden="true" />{" "}
        <button type="button" className="link-button" popoverTarget={PRIVACY_NOTE}>
          {words.privacy}
        </button>
      </p>

      <PrivacyNote />

      {/* A trap for bots that fill every input: off screen, out of the
          tab order and hidden from assistive technology. */}
      <div className="honeypot" aria-hidden="true">
        <label htmlFor={HONEYPOT}>Website</label>
        <input id={HONEYPOT} name={HONEYPOT} type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {FIELDS.map(({ name, max }) => {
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
              {words.labels[name]}
            </label>
            {error && (
              <p id={`${name}-error`} className="field__error">
                <LuCircleAlert className="icon" aria-hidden="true" />
                {error}
              </p>
            )}
            {name === "message" ? (
              <textarea {...shared} rows={6} />
            ) : (
              <input {...shared} type={name === "email" ? "email" : "text"} autoComplete={name === "subject" ? "off" : name} />
            )}
            {counted && (
              <p id={`${name}-count`} className="meta field__count">
                {words.count(count, max)}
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
          {sending ? words.sending : words.submit}
        </button>
        {/* Always present, so screen readers are listening before it changes. */}
        <div className="contact-form__status" aria-live="polite">
          {sending && slow && <p className="form-feedback">{words.slow}</p>}
          {state.status === "sent" && (
            <p className="form-feedback form-feedback--success">
              <LuCircleCheck className="icon" aria-hidden="true" />
              {state.feedback}
            </p>
          )}
          {(state.status === "warning" || state.status === "error") && (
            <p className={`form-feedback form-feedback--${state.status}`}>
              <ProblemIcon className="icon" aria-hidden="true" />
              <span>
                {state.feedback} {words.orEmail}{" "}
                <a href={`mailto:${PERSON.email}`}>
                  {/* On the narrowest phone it is longer than the line. */}
                  {mailbox}@<wbr />
                  {host}
                </a>
                .
              </span>
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
