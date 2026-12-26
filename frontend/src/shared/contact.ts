// The contact form's rules, shared by the form
// (src/components/home/ContactForm.tsx) and the API that receives it
// (worker/contact.ts). One definition, so the browser stops input at exactly
// the length the API would refuse.

export const CONTACT_ENDPOINT = "/api/contact";

export const FIELDS = [
  { name: "name", label: "Name", max: 100 },
  { name: "email", label: "Email", max: 100 },
  { name: "subject", label: "Subject", max: 200 },
  { name: "message", label: "Message", max: 5000 },
] as const;

export type FieldName = (typeof FIELDS)[number]["name"];
export type ContactValues = Record<FieldName, string>;

// Hidden from people, filled by bots that complete every input. A submission
// that fills it gets the same answer as a real one and is not sent.
export const HONEYPOT = "website";

// Cloudflare Turnstile proves a person is at the form: the widget in it earns
// a token, and the API checks that token with Cloudflare before anything else
// costs quota. The site key is public and works only on the site's address;
// the secret is a Worker secret (docs/deployment.md).
export const TURNSTILE_SITE_KEY = "0x4AAAAAAG3vE3VZnNulVm7W";
// Cloudflare's published test key, which passes everywhere, for a local run.
export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";
// The field the token travels in, under the name Turnstile itself uses.
export const TURNSTILE_FIELD = "cf-turnstile-response";
// Named by the widget and required by the API, so a token earned elsewhere
// is refused here. Cloudflare's own limit on a token's length.
export const TURNSTILE_ACTION = "contact";
export const TURNSTILE_MAX_TOKEN = 2048;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Control characters and unpaired surrogates pass EMAIL_RE but no mailbox can
// hold them. Brackets, quotes and separators are legal only in forms no mail
// provider issues, and in a Reply-To they can pass a display name or a second
// address along. An address cannot be cleaned without becoming another one,
// so each of these is refused.
const EMAIL_UNSENDABLE_RE = /[\p{Cc}\p{Cs}<>()[\],;:"\\]/u;
// Characters that print nothing, such as the ones that reverse text direction,
// can make an address read as another. The two joiners stay: a domain name in
// Persian or an Indic script may hold one.
const EMAIL_INVISIBLE_RE = /(?![\u200C\u200D])\p{Cf}/u;

const isEmail = (value: string) => EMAIL_RE.test(value) && !EMAIL_UNSENDABLE_RE.test(value) && !EMAIL_INVISIBLE_RE.test(value);

export type FieldErrors = Partial<Record<FieldName, string>>;

// What each problem is called. The API says it in a sentence, for whoever calls
// it; the form has a word or two, beside the field's name (content/en.ts).
export interface ErrorWords {
  required: (label: string) => string;
  long: (label: string, max: number) => string;
  email: (typed: string) => string;
}

const ERRORS: ErrorWords = {
  required: (label) => `${label} is required.`,
  long: (label, max) => `${label} must be ${max} characters or fewer.`,
  email: () => "Enter a valid email address, like name@example.com.",
};

// Every field's problem, if it has one, with the trimmed values. Unknown or
// non-string input counts as empty. The form shows all errors at once.
export function contactErrors(input: unknown, words: ErrorWords = ERRORS): { values: ContactValues; errors: FieldErrors } {
  const body = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const values = {} as ContactValues;
  const errors: FieldErrors = {};
  for (const { name, label, max } of FIELDS) {
    const raw = body[name];
    const value = typeof raw === "string" ? raw.trim() : "";
    values[name] = value;
    if (!value) errors[name] = words.required(label);
    else if (value.length > max) errors[name] = words.long(label, max);
  }
  if (!errors.email && !isEmail(values.email)) errors.email = words.email(values.email);
  return { values, errors };
}

export type Validation =
  | { ok: true; values: ContactValues }
  | { ok: false; field: FieldName; error: string };

// The API's view: the values, or the first problem in form order.
export function validateContact(input: unknown): Validation {
  const { values, errors } = contactErrors(input);
  const first = FIELDS.find(({ name }) => errors[name]);
  return first ? { ok: false, field: first.name, error: errors[first.name]! } : { ok: true, values };
}

// The bodies the API answers with, so the form can rely on their shape.
export type ContactResponse = { ok: true } | { ok: false; error: string; field?: FieldName };
