// What the API answers with: JSON for the form's script, and a plain page for
// a form the browser posted itself.
import { PERSON } from "../src/content/site.ts";
import type { ContactResponse } from "../src/shared/contact.ts";

// public/_headers covers files only, so the API states its own. The HSTS
// value is the one there; the invariants test keeps the two the same.
export const API_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

export type Answer = (status: number, body: ContactResponse, headers?: Record<string, string>) => Response;

export const answerWithJson: Answer = (status, body, headers) => Response.json(body, { status, headers: { ...API_HEADERS, ...headers } });

const EMAIL_LINK = `<a href="mailto:${PERSON.email}">${PERSON.email}</a>`;

// A post with no token came from a page without its script, or from a script
// that is not the page; either way the visitor is told what the form needs.
export const NEEDS_SCRIPT = "This form needs JavaScript, which it uses to check that a person, not a bot, is sending it.";

const PAGES = {
  en: {
    sent: ["Message sent", "Thanks, your message is on its way. I will reply by email."],
    title: "Message not sent",
    why: (error: string) => error,
    back: "Your browser's Back button returns to the form, which usually still holds what you wrote.",
    email: "You can also email me at",
    home: ["/#contact", "Back to the site"],
  },
  it: {
    sent: ["Messaggio inviato", "Grazie, il messaggio è partito. Risponderò per email."],
    title: "Messaggio non inviato",
    // A browser that posts the form itself has no token, so it hardly ever gets another answer.
    why: (error: string) =>
      error === NEEDS_SCRIPT
        ? "Questo modulo ha bisogno di JavaScript: lo usa per controllare che a scrivere sia una persona e non un bot."
        : "In questo momento non è stato possibile inviare il messaggio.",
    back: "Con il tasto Indietro del browser torni al modulo, che di solito conserva ancora quello che hai scritto.",
    email: "Puoi anche scrivermi a",
    home: ["/it/#contact", "Torna al sito"],
  },
};

// The language of the page the form was on, which a browser names to its own site.
export const languageOf = (request: Request) => (/^https?:\/\/[^/]+\/it\//.test(request.headers.get("Referer") ?? "") ? "it" : "en");

// Every string here is the site's own; nothing the visitor typed is echoed.
export const answerWithPage =
  (language: keyof typeof PAGES): Answer =>
  (status, body, headers) => {
    const words = PAGES[language];
    const [title, ...paragraphs] = body.ok ? words.sent : [words.title, words.why(body.error), words.back, `${words.email} ${EMAIL_LINK}.`];
    const [href, home] = words.home;
    return new Response(
      `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head>` +
        `<body><h1>${title}</h1>${paragraphs.map((text) => `<p>${text}</p>`).join("")}<p><a href="${href}">${home}</a></p></body></html>`,
      { status, headers: { ...API_HEADERS, ...headers, "Content-Type": "text/html; charset=utf-8" } }
    );
  };
