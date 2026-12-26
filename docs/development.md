# Development

## Setup

Node 24 (pinned in `.nvmrc`; any of `^22.19 || ^24.5 || >=26` works).

```bash
npm run install:all          # npm ci in frontend/
npm run dev                  # Vite on :5173, client-rendered, all pages
npm ci --prefix deploy       # once: Wrangler, from its own lockfile
npm run dev:api              # wrangler dev on :8787, the Worker and its limiter
```

Vite proxies `/api` to `:8787`, so with both running the form posts to the
local Worker. Without `dev:api` the form reports that the server could not be
reached; it never posts to production. To send real mail locally, copy
`frontend/.dev.vars.example` to `frontend/.dev.vars` and fill it in; the file
is gitignored. Without it the API answers 503. The example already holds
Cloudflare's test secret for Turnstile, and off the site's own address the
page uses the matching test site key, so the widget passes at once; the API
accepts that pass only on `localhost` and `127.0.0.1`.

Wrangler is not a dependency of the site. `deploy/` holds its manifest and
lockfile and nothing else, so only the deploy and local API work install it;
`npm --prefix deploy run wrangler -- <command>` runs it against `frontend/`.

The dev server renders in the browser only. To see the prerendered pages, build
and serve them with their production headers:

```bash
npm run build
npm --prefix frontend run preview  # http://127.0.0.1:4174
```

## Commands

From the repository root:

| Command | What it does |
|---|---|
| `npm run lint` | ESLint over the app, the Worker, the scripts and the tests |
| `npm run typecheck` | `tsc --noEmit` with strict settings |
| `npm test` | Content, translation, routing and Worker tests, then the repository invariants |
| `npm run build` | The prebuild gate (lint, types, tests, invariants), then client build, SSR build and prerender into `frontend/dist` |
| `npm run test:e2e` | Playwright and axe against `frontend/dist` (needs a build) |

In `frontend/`: `npm run size` checks the size budgets in `.size-limit.js`
after a build. `npm run build --ignore-scripts` skips the gate, as CI does
because it runs the same checks as separate steps.

The scripts start each tool by its entry file (`node node_modules/vite/bin/vite.js`)
and not by its name: npm's launchers on Windows fail in a folder whose path
contains `&`.

## Editing content

| To change | Edit |
|---|---|
| Name and its shorter forms, role, links, work authorisation, languages | `src/content/site.ts` |
| A role or a degree | `src/content/experience.ts` |
| A project's summary, pipeline, decision or result | `src/content/projects.ts` |
| A case study's prose, tables or diagrams | `src/case-studies/<slug>.tsx` |
| Skills | `src/content/skills.ts` |
| The hero's copy, the opening film's line, the lines between the sections, the scenes' words, the form's messages and every other label | `words` in `src/content/en.ts` |
| The About story, its open-source pull requests and counts | `src/components/home/Story.tsx` |
| Any of these in Italian | `src/content/it.ts`, `src/case-studies/it/<slug>.tsx`, `src/components/home/it/Story.tsx` |

Rules that keep the content honest:

- **Both languages change together.** The types catch a missing phrase and
  `test/italian.test.ts` a figure, a link or a section that differs; nothing
  checks that a sentence still means the same.
- **Experience follows the CVs**, which are kept outside this repository. A
  figure goes on the site only if a CV or the project's own repository or
  report states it.
- **A result carries its caveat** in the same sentence, and a test count never
  headlines a project. The content tests check the second.
- **A skill is "shown"** only if a project or role on the site uses it; the
  rest go under "familiar".
- **The open-source counts in About carry their month.** Count both again on
  GitHub before changing a figure or the month: pull requests still open in
  other people's repositories, and reviews left on other people's pull
  requests.
- **Copy uses characters the font subset can draw.** The content tests scan
  every source file; use an icon from `react-icons` for arrows and symbols.
- **Facts repeated outside the repository** (the CVs, LinkedIn, the GitHub
  profile README, each project's README) are not checked by anything here.
- **A case study's `updated` moves with what it says.** Change a case study's
  copy, figures, tables or diagrams, in its file or in its entry in
  `projects.ts`, and set that entry's `updated` to the day; a reformat or a
  refactor that changes nothing a reader sees leaves it. It is the page's
  `lastmod` in the sitemap and its article's `dateModified`. The content tests
  hold `published` <= `updated` <= `SITE.updated`, so move `SITE.updated` too.

Adding a project means an entry in `projects.ts` with `published` and
`updated` set to the day it goes live, its Italian words in `it.ts`, a case
study in `src/case-studies/` and one in `src/case-studies/it/`, both named by
its slug, a scene in `components/home/scenes.ts`, and optionally screenshots in
`src/assets/projects/` (`<name>-480`, `-960`, `-1440` and `-1920`, each
`.avif` and `.webp`, cut 2:1 from a master at least 1920px wide) and a demo
video in `src/assets/demos/` ([design](design.md#generated-assets)). Its social
card is drawn from the entry: run `scripts/gen-og-card.mjs` as
[design](design.md#generated-assets) describes and commit
`public/images/og/<slug>.png`; the content tests fail until it is there, and
run it again when a title or subtitle changes. The route, the sitemap and the
structured data follow from the data. Moving
`SITE.updated` in `site.ts` marks the content as reviewed; the footer, the
home page's `lastmod` and the `ProfilePage`'s `dateModified` read it.

## Tests

| Layer | Where | What it covers |
|---|---|---|
| Content and logic | `frontend/test/content.test.ts` | Project and experience rules, the font subset, routes round-trip, retired addresses, unique titles and descriptions, the name leading the home page's title and description, structured data per page (one graph, every reference defined on its page, one person, each page's own dates), a case study's dates in order, each page's social card (a case study's own, a 1200x630 PNG, none left without a case study), the name's other forms, the form's rules |
| Translation | `frontend/test/italian.test.ts` | Each case study in both languages with the same figures, links and sections, the same figures in every sentence of the content, no word stuck to the code beside it, and the scenes' lines inside their grid |
| IndexNow | `frontend/test/indexnow.test.ts` | Which pages a deploy reports: the sitemap read as address and date, and compared with the one that is live |
| Worker | `frontend/worker/test/` | Every status the API returns, the Turnstile check before any quota (missing, refused, unanswered and unconfigured, and what siteverify is sent), the honeypot answering like a real send, the body cap, origin checks, logs without personal data, the limiter's window and alarm, IPv6 keys, email escaping, byte ranges for the demo videos, a missing file answered with a 404 no browser keeps |
| Invariants | `test/invariants.test.ts` | 7:1 text contrast in both themes and on the dock's glass, colours only from tokens, a strict CSP with no inline code, each stylesheet loaded once, the Wrangler config, the Node pin, versions, no em dashes |
| Browser | `frontend/e2e/` | The built pages under their production headers, by subject below |

The browser suite answers the contact API, the analytics beacon and Turnstile
itself, so a run sends no message, counts no page view and asks Cloudflare
nothing. What each file in `frontend/e2e/` covers:

| File | What it covers |
|---|---|
| `pages.spec.ts` | Every page: no console errors, no cookies, no request to another host but the analytics beacon and, near the form, Turnstile; axe (WCAG 2.2 AA and best practice) and the 7:1 rule in light and dark; only its own chunk loaded; its `lastmod` in the sitemap; its social card served as a PNG. Also the home page's heading, the 404 page, retired addresses, and `rel="me"` on the links to the person's own profiles and on no other |
| `layout.spec.ts` | No sideways scroll from 280 to 2560 px, the sections in the order of `SECTIONS`, the dock at every width in both languages with each name on one line, nothing focused under it, section headings that stay in view, the measure of running text, no text under 14 px, the dock's lens in step with the page and drawn by hand, links within a page leaving the address clean, a project's name leading to its case study, the facts and the resume in each language offered once, every section reachable without JavaScript |
| `language.spec.ts` | Which language opens and what the switch remembers, the 404 page and the form in Italian, the `hreflang` links |
| `opening.spec.ts` | The opening film: when it plays and when not, that nothing but Escape ends it early, that a slow computer is spared it, and the page without JavaScript |
| `motion.spec.ts` | The scenes and the background rest within five seconds and answer the pointer; the caret writes with the scroll, unwrites on the way back and waits at the end of a line; all of it still and complete with reduced motion |
| `case-studies.spec.ts` | Contents lists and diagrams, the contents list on a phone, previous and next round every case study, demo videos that load only when played and can be jumped through, the poster's link to the recording without JavaScript, and at phone width tables and diagrams reachable by keyboard, captions in frame, legible labels and axe |
| `contact.spec.ts` | Every state of the form and of its Turnstile check, which is seen only when it asks for something, the privacy note, and text typed before the script loads or put back by the browser |
| `reload.spec.ts` | A page whose chunk the browser remembers as missing works on the next visit and never reloads more than once; a page brought back after a release is replaced, but not over a message someone has begun |
| `preferences.spec.ts` | The theme: the system's, the visitor's choice and what is remembered; the two grounds in turns with all text at 7:1 on both; reduced motion, print, a stylesheet that arrives late |

CI runs the suite in Chromium, Firefox and WebKit, one job each. To run one
engine locally:

```bash
cd frontend
npm run test:e2e -- --project=firefox
E2E_NO_UPGRADE=1 npm run test:e2e -- --project=webkit
```

A test starts without the opening film unless it asks for it
(`e2e/support.ts`), and the opening's own tests put a stand-in in the place of
its drawing: a machine without a graphics card, which CI is, does not play it.

WebKit needs `E2E_NO_UPGRADE=1` because Playwright's WebKit applies the CSP's
`upgrade-insecure-requests` to `http://127.0.0.1` and then loads nothing; the
test server drops that directive when asked.

What is not tested automatically: real delivery through Resend (the Worker
tests replace the mailer, and the live check reads only whether the secrets
are set), how the motion looks on a real graphics card, the quality of the
Italian, and the truth of the content, which no test can judge.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `npm ci` fails with `EPERM` on Windows | Vite or the test server holds a native binary open. Stop them first. |
| A Git Bash argument `/` became `C:/Program Files/Git/` | Git Bash path conversion. Prefix the command with `MSYS_NO_PATHCONV=1`. |
| The form says the server could not be reached in development | `npm run dev:api` is not running. |
| `npm run build` stops before Vite | The prebuild gate failed; its output names the check. |
| The opening film does not play | It played in this tab, the address names a section, the system asks for less motion, or the browser draws without a graphics card. A reload plays it in the first case. |
| A hydration warning in the console | Something renders differently at build time and in the browser. Move it into an effect. |
