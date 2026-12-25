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

// Every string here is the site's own; nothing the visitor typed is echoed.
export const answerWithPage: Answer = (status, body, headers) => {
  const title = body.ok ? "Message sent" : "Message not sent";
  const paragraphs = body.ok
    ? ["Thanks, your message is on its way. I will reply by email."]
    : [
        body.error,
        "Your browser's Back button returns to the form, which usually still holds what you wrote.",
        `You can also email me at ${EMAIL_LINK}.`,
      ];
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head>` +
      `<body><h1>${title}</h1>${paragraphs.map((text) => `<p>${text}</p>`).join("")}<p><a href="/#contact">Back to the site</a></p></body></html>`,
    { status, headers: { ...API_HEADERS, ...headers, "Content-Type": "text/html; charset=utf-8" } }
  );
};
