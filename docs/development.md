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
| `npm run lint` | ESLint over the app, the Worker, the scripts and the tests, those at the root included |
| `npm run typecheck` | `tsc --noEmit` with strict settings |
| `npm test` | Content, translation, routing and Worker tests, then the repository invariants |
| `npm run build` | The prebuild gate (lint, types, tests, invariants), then client build, SSR build and prerender into `frontend/dist` |
| `npm run test:e2e -- --project=chromium` | Playwright and axe against `frontend/dist` (needs a build and, once, [the browsers](#tests)) |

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
| A case study's prose, steps, tables or diagrams | `src/case-studies/<slug>.tsx` |
| What a demo film shows and says | `scripts/demos/films.js`, then make the film again ([design](design.md#demo-films)) |
| Skills | `src/content/skills.ts` |
| The hero's copy, the words of the opening film, the lines, the scenes, the scroll's films and the asides, the form's messages and every other label | `words` in `src/content/en.ts` |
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
- **A figure in a demo film is in the picture.** When one changes, the film is
  made again, and the steps and the caption beside it on the page change with it.
- **What is made up in a scene says so**, in the note under it.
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

Moving `SITE.updated` in `site.ts` marks the content as reviewed; the home page's
`lastmod` and the `ProfilePage`'s `dateModified` read it, and no page shows it.

### Adding a project

The route, the sitemap and the structured data follow from the entry in
`projects.ts`. The rest is made by hand, under the project's slug:

1. The entry in `src/content/projects.ts`, with `published` and `updated` set to the
   day it goes live, and its Italian words in `it.ts`.
2. In `words` of `en.ts` and `it.ts`: `films.<slug>`, a line and four steps, and one
   more aside in `asides.projects`, which follows the order of the projects.
3. The case study, `src/case-studies/<slug>.tsx` and `it/<slug>.tsx`. `CaseStudy`
   asks for its parts by name ([design](design.md#the-case-studies)); a part that is
   missing does not compile.
4. Its scene for the scroll, a component in `components/case-study/` built on
   `Stage` and passed as `scene`, with its words in `en.ts` and `it.ts`.
5. Its scene in characters for the home page, in `components/home/scenes.ts`.
6. The film the scroll plays, `src/assets/films/<slug>.webp` and
   `<slug>-still.webp`, and its cut in `components/home/Shown.tsx`
   ([design](design.md#scene-films)).
7. The demo film in both languages: a recording in `scripts/demos/record.mjs`, an
   entry in `films.js`, and a run of `gen-demos.mjs`
   ([design](design.md#demo-films)).
8. The social card: run `scripts/gen-og-card.mjs` and commit
   `public/images/og/<slug>.png` ([design](design.md#social-cards)). Run it again
   when a title or subtitle changes.

The content tests fail until the case study in both languages and the card are
there.

## Tests

| Layer | Where | What it covers |
|---|---|---|
| Content and logic | `frontend/test/content.test.ts` | Project and experience rules, the font subset, routes round-trip, retired addresses, unique titles and descriptions, the name leading the home page's title and description, structured data per page (one graph, every reference defined on its page, one person, each page's own dates), a case study's dates in order, each page's social card (a case study's own, a 1200x630 PNG, none left without a case study), the name's other forms, the form's rules |
| Translation | `frontend/test/italian.test.ts` | Each case study in both languages with the same figures, links and sections, the same figures in every sentence of the content, no word stuck to the code beside it, and the lines of the scenes in characters inside their grid |
| Deploy check | `frontend/test/verify-deploy.test.ts` | What `verify-deploy.mjs` says of a site: a good one passes, each thing that can be wrong is named, a connection that breaks once is asked again |
| IndexNow | `frontend/test/indexnow.test.ts` | Which pages a deploy reports: the sitemap read as address and date, and compared with the one that is live |
| Worker | `frontend/worker/test/` | Every status the API returns, the Turnstile check before any quota (missing, refused, unanswered and unconfigured, and what siteverify is sent), the honeypot answering like a real send, the body cap, origin checks, logs without personal data however a send ends, a message through all of the Worker with only Cloudflare and Resend replaced, the limiter's window and alarm, IPv6 keys, email escaping, byte ranges for the demo films, a missing file answered with a 404 no browser keeps |
| Invariants | `test/invariants.test.ts` | 7:1 text contrast in both themes and on the dock's glass, colours only from tokens, a strict CSP with no inline code, each stylesheet loaded once, a poster for each demo film and its index before its frames, the Wrangler config, the workflows (each action pinned to a commit, read only, a time limit on every job, the jobs `main` waits for, WebKit's check green only with all its parts, no deploy without them), both lockfiles from the npm registry with hashes, the Node pin, versions, links between the documents, no em dashes |
| Browser | `frontend/e2e/` | The built pages under their production headers, by subject below |

The browser suite answers the contact API, the analytics beacon and Turnstile
itself, so a run sends no message, counts no page view and asks Cloudflare
nothing. What each file in `frontend/e2e/` covers:

| File | What it covers |
|---|---|
| `pages.spec.ts` | Every page: no console errors, no cookies, no request to another host but the analytics beacon and, near the form, Turnstile; axe (WCAG 2.2 AA and best practice) and the 7:1 rule in light and dark; only its own chunk loaded; its `lastmod` in the sitemap; its social card served as a PNG. Also the home page's heading, the 404 page, retired addresses, and `rel="me"` on the links to the person's own profiles and on no other |
| `layout.spec.ts` | No sideways scroll from 280 to 2560 px, the sections in the order of `SECTIONS`, the dock at every width in both languages with each name on one line, what it holds on a case study and while a project is being read, the way home in a pane of its own away from the home page, all of it in one row in the middle of the window, its way back to the top, no way round the site outside it, nothing in it over or under that row, one of its keys pressed right after another, a part that is far coming in without anything between being seen, whatever else the visitor does ending the way there, its line empty as a part begins and full at its end, every icon of it there wherever the page stands, the light in the pane with the theme, nothing focused under it, section headings that stay in view, the measure of running text, no text under 14 px, the dock's lens in step with the page, at once on what is pressed, and drawn by hand, its names in one line under a pointer, links within a page leaving the address clean, a project's name leading to its case study, the facts and the resume in each language offered once, the hero's words in the middle of the window, every section reachable without JavaScript |
| `language.spec.ts` | Which language opens and what the switch remembers, the 404 page and the form in Italian, the `hreflang` links |
| `opening.spec.ts` | The opening film: what it says in each language, within five seconds and inside every window; when it plays and when not, and that it is not loaded when it does not; that nothing but Escape ends it early, and that a slow computer is spared it; the page without JavaScript |
| `motion.spec.ts` | The scenes in characters and the background rest within five seconds and answer the pointer; the caret writes with the scroll, unwrites on the way back, goes with the reader from part to part and stands right behind every line and title; a press in the dock brings it onto that part's title once, it does not shake behind a title that settles, no line is written without it, and what comes off it does not widen the page; the wheel at the foot of the page, and slower while a line is written; the end of a page on one line, with the caret back beside it; the cup as full as what is left to read; a project sliding in over the page before it while its own script waits, and off again on the way back, to where that page was left; all of it still and complete with reduced motion |
| `scenes.spec.ts` | One scene after each section and under each job, and never two in a row; every scene complete with reduced motion and without JavaScript; the same place of the page showing the same moment on the way down and on the way up; the page slowing down into a scene and speeding up out of it without a stop, and going on as soon as it has ended; an end on every page; every scene whole in windows from 320 by 568 to 1920 by 1080, in both languages |
| `phone.spec.ts` | The page under a finger: no scene pinned, each played by itself within five seconds whenever it is seen, again at a tap, and drawn along by a finger that goes sideways; a line written to its end; the code behind the top of the page only; a film that comes too late left out; the page not pushed about by the browser's own bars; the dock small on the way down, whole on the way up and after a first press, with the theme and the language staying where they are |
| `case-studies.spec.ts` | The parts of every case study in their order, what is folded away, by pointer and by keyboard; the demo film in the page's language, loaded only when it is played, that can be jumped through and is told in words; the poster's link to it without JavaScript; `#demo`; the dock's Previous and Next side by side, and along all the studies, with an end at the first and the last; and at phone width, unfolded, tables and diagrams reachable by keyboard, captions in frame, legible labels and axe |
| `contact.spec.ts` | Every state of the form and of its Turnstile check, which is seen only when it asks for something, the privacy note, and text typed before the script loads or put back by the browser |
| `reload.spec.ts` | A page whose chunk the browser remembers as missing works on the next visit and never reloads more than once; a page brought back after a release is replaced, but not over a message someone has begun |
| `preferences.spec.ts` | The theme: the system's, the visitor's choice and what is remembered; the two grounds in turns with all text at 7:1 on both, never the other theme's; the caret with reduced motion; print, with what a case study folds away open; a stylesheet that arrives late |

CI runs the suite in Chromium, Firefox and WebKit, the last in three parts at once
(`--shard=1/3` and so on: the number is in the name of the job). The browsers are
not part of `npm run install:all`; Playwright downloads the ones it is asked for.
To run one engine locally:

```bash
cd frontend
node node_modules/@playwright/test/cli.js install chromium firefox webkit   # once
npm run test:e2e -- --project=chromium
npm run test:e2e -- --project=firefox
E2E_NO_UPGRADE=1 npm run test:e2e -- --project=webkit
```

A test starts without the opening film unless it asks for it (`e2e/support.ts`).
CI has no graphics card, so there the site leaves out what it leaves out for any
computer without one ([design](design.md#motion)), and the tests of a WebGL drawing
are skipped where the browser has no WebGL2. WebKit's screen has the scale 1 there, as
the other two have everywhere; locally it has Safari's 2 (`playwright.config.ts`).

WebKit needs `E2E_NO_UPGRADE=1` because Playwright's WebKit applies the CSP's
`upgrade-insecure-requests` to `http://127.0.0.1` and then loads nothing; the
test server drops that directive when asked. A run without `--project` takes all
three engines and fails in WebKit for the same reason.

What is not tested automatically: real delivery through Resend (the Worker
tests replace the mailer, and the live check reads only whether the secrets
are set), how the motion looks on a real graphics card, what the demo films show
and say, the quality of the Italian, and the truth of the content, which no test
can judge.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `npm ci` fails with `EPERM` on Windows | Vite or the test server holds a native binary open. Stop them first. |
| A Git Bash argument `/` became `C:/Program Files/Git/` | Git Bash path conversion. Prefix the command with `MSYS_NO_PATHCONV=1`. |
| The form says the server could not be reached in development | `npm run dev:api` is not running. |
| Playwright says that a browser's executable does not exist | The browsers are not there yet, or are of an older Playwright. Install them, as under [Tests](#tests). |
| `npm run build` stops before Vite | The prebuild gate failed; its output names the check. |
| The opening film does not play | It played in this tab, the address names a section, the page was reloaded, or the system asks for less motion or less data. A new tab plays it. |
| Nothing types itself out behind the page | The browser draws without a graphics card, or the system asks for less motion. |
| The pointer or the scroll bar is the system's own | The pointer needs a mouse or a trackpad, and the bar a browser that lets a page draw it; elsewhere it has the site's colours only. |
| The wheel does not move the page as far as elsewhere | `components/layout/pace.ts` sets its pace ([design](design.md#motion)). |
| `gen-demos.mjs` finds no recordings | They are not in the repository. Record them, or name their folder in `DEMO_TAKES` ([design](design.md#demo-films)). |
| A hydration warning in the console | Something renders differently at build time and in the browser. Move it into an effect. |
