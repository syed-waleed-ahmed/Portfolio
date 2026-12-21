# CLAUDE.md

Guidance for AI coding agents working in this repository. Read the doc for the area you touch:
[architecture](docs/architecture.md), [development](docs/development.md), [deployment](docs/deployment.md),
[design](docs/design.md).

## What this is

The portfolio of Syed Waleed Ahmed, AI software engineer, live at https://www.syedwaleedahmed.me/. The repository is
public and is read as a work sample, so docs and comments are part of the product.

One npm project in `frontend/`: a React 19 + TypeScript site, prerendered per page at build time, plus a Cloudflare
Worker (`frontend/worker/`) that serves the contact API from the same origin. The root `package.json` only
delegates, and holds `test/invariants.test.ts`; `deploy/` holds only Wrangler's manifest and lockfile. There is no database, no login, no cookie and no client router; the only scripts from another host are Cloudflare
Web Analytics' beacon, which counts page views without cookies, and Cloudflare Turnstile, loaded near the contact form.

## Commands

From the repository root:

```bash
npm run install:all   # npm ci in frontend/
npm run dev           # Vite on :5173 (client render only)
npm run dev:api       # wrangler dev on :8787; Vite proxies /api to it (npm ci --prefix deploy once)
npm run lint && npm run typecheck
npm test              # content, routing and Worker tests, then invariants
npm run build         # prebuild gate, then client build, SSR build, prerender
npm run test:e2e      # Playwright + axe against frontend/dist (build first)
```

In `frontend/`: `npm run size` (budgets in `.size-limit.js`), `npx playwright test --project=firefox`, and
`E2E_NO_UPGRADE=1 npx playwright test --project=webkit`. Single test: `node --test --test-name-pattern="structured data"
"test/**/*.test.ts"`, or `npx playwright test -g "contact form"`.

Which checks apply: any change needs lint, typecheck and `npm test`; anything rendered needs a build and the browser
suite; a new dependency or a change to what the entry imports needs `npm run size`. CI runs all of them.

## Architecture in brief

- `src/routes.ts` lists every page (`PAGES`); `scripts/prerender.mjs` writes each to `dist/` with its head from
  `src/head.ts`, preload links for the page's chunks from Vite's manifest, and `sitemap.xml`, `_redirects` and
  `.well-known/security.txt`. The address of a removed page goes into `RETIRED` in the same file, and `_redirects`
  sends it on. `main.tsx` matches the URL, loads that page's chunk, and hydrates. Render output must be identical at
  build time and in the browser: read `window`, dates or randomness in effects. In-page links stay
  plain fragment links; `components/layout/InPageLinks.tsx` keeps the fragment out of the address bar.
- Facts live once in `src/content/` (`site.ts`, `projects.ts`, `experience.ts`, `skills.ts`). These, `routes.ts`,
  `head.ts` and `src/shared/` use relative `.ts` imports and no JSX, because Node loads them with type
  stripping for the tests, the prerender and the Worker. The invariants test enforces it. Elsewhere use the `@/` alias.
- A case study is `src/case-studies/<slug>.tsx` using `components/case-study/CaseStudy.tsx`; its diagrams are
  `DiagramSpec` data drawn by `Diagram.tsx`. Adding a project means a `projects.ts` entry, with `published` and
  `updated` set to the day it goes live, that file, and its social card in `public/images/og/<slug>.png` from
  `scripts/gen-og-card.mjs` ([design](docs/design.md), Generated assets; run it again when a title or subtitle
  changes); the route, sitemap and structured data follow.
- The contact API (`worker/contact.ts`): parse, validate, the Turnstile check (`worker/turnstile.ts`), rate-limit,
  honeypot, the day's cap, send, in that order. The page earns the token in `components/home/useTurnstile.ts`.
  Its rules come from `src/shared/contact.ts`, which the form imports too. The limiter is a Durable Object
  (`worker/limiter.ts`), one per client and one for everyone. `worker/index.ts` may export only the handler and that
  class: the runtime refuses to start on any other export.
  Logs carry event names only, never what a visitor typed.

## Content rules

- **Experience follows the current CVs** in `D:\Documents\Employment\Resume\source\` (AI, Backend and ML versions,
  with one employment history and the same role titles). Each claim was traced to repository evidence on
  2026-11-29: check a title or a figure against its repository again before changing it. Never invent or round up
  a figure. A project figure must come from that project's own repository or report; RemindrAI's from the thesis
  and MemorAIz repositories, which are private.
- **Every result carries its caveat** in the same sentence (author-written sets, small samples, lexical metrics, no
  human validation). A test count never headlines a project; the content tests enforce it.
- **Skills are split**: "shown" only if a project or role on the site uses it; otherwise "familiar".
- **RemindrAI confidentiality**: describe the design in prose and redrawn diagrams. Never publish its code, schema,
  live URLs, internal screenshots, environment variable names, or open weaknesses of the live system.
- **Copy uses only characters in the font subset** (`FONT_RANGES` in `test/content.test.ts`); use `react-icons` for
  arrows and symbols. Facts repeated outside the repo (CVs, LinkedIn, the GitHub profile README, project READMEs)
  are not checked by anything here.
- Work authorisation and language levels are shown as the CVs state them; do not infer anything beyond that.

## Design rules

- Colours only through roles in `src/styles/tokens.css`, defined for light and dark. Every text colour holds 7:1 on
  every surface in both themes and control borders 3:1; the invariants test computes this, and no other stylesheet
  may write a colour (print token values excepted).
- No text under 14px. No `style` attributes in components and no inline scripts: the CSP allows neither, and the
  invariants test fails on both.
- All component CSS is `@import`ed by `src/styles/index.css`, so every prerendered page links one stylesheet.
- No CSS framework, animation library or UI kit. Motion is limited to hover and focus transitions and the caret.
  Declare a transition on the `:hover` state, never on the element at rest: at rest it also runs when the stylesheet
  arrives late, for anything inside a size container in Chromium ([design](docs/design.md), Motion).
- Section content lays itself out with container queries on its column (`.section__body`), not media queries: the
  column is 20rem narrower than the page once the section head sits beside it.
- Keep the personal touches: the hand-drawn crewmate favicon and the `hi, Waleed here.` greeting as the page's first
  line.

## Things that fail silently

- **The Worker's secrets** (`RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_TO`, `TURNSTILE_SECRET_KEY`) are set with
  `wrangler secret put`, not in the repo. Missing, the form answers 503 and `verify-deploy.mjs` fails the deploy.
- **The Turnstile widget** lives in the Cloudflare dashboard, for `www.syedwaleedahmed.me` only; its site key is in
  `src/shared/contact.ts`. Delete it or change its hostname and every send is refused with a 403 that nothing else
  reports. Rotating its secret means setting the Worker secret again ([deployment](docs/deployment.md)).
- **The sending domain**: Resend's DKIM, `send`, `rsend` and `_dmarc` records in the Cloudflare zone let the form
  send from `contact@syedwaleedahmed.me`; remove one and mail stops. The daily `health.yml` checks them and the apex
  SPF record ([deployment](docs/deployment.md)).
- **The Cloudflare zone**: "Always Use HTTPS" and the redirect rule from the bare domain to `www` live in the dashboard;
  `verify-deploy.mjs` checks both after each deploy. A CAA record lives there too, which `health.yml` checks daily.
  HSTS, a rate limit on `/api/` and three settings that keep the pages as built (cache TTL, no email obfuscation, no
  error logging) live there and nothing checks them. Because of the CAA record, a host served from elsewhere needs its
  provider's certificate authority added first ([deployment](docs/deployment.md)).
- **Search and analytics accounts**: Google Search Console's Domain property is verified by a
  `google-site-verification` TXT record at the zone's apex, which `health.yml` checks daily; delete it and the account
  loses the site. Bing Webmaster Tools holds the `www` site, imported from Search Console. The beacon's token in
  `head.ts` belongs to the `www.syedwaleedahmed.me` site in Cloudflare Web Analytics; delete that site and counting
  stops with no error ([deployment](docs/deployment.md#search-and-analytics)).
- **The `main` ruleset** (repository settings) takes changes only through a pull request and requires five CI
  checks by job name. Rename a job in `ci.yml` and no pull request can merge until the ruleset names the new one.
- **The domain** is registered at Spaceship until 2027-12-22 with auto-renew off; `health.yml` reads the date from
  the registry and fails every day from 60 days before it. DNSSEC is on, with the DS record at Spaceship: delete it
  before moving the nameservers or the registrar, or the domain stops resolving.
- **`public/sw.js`** is a kill switch for a service worker an old version installed. Keep it.
- **`public/<32 hex characters>.txt`** is the IndexNow key, its name and its content the same. Keep it: renamed or
  deleted, every submission is refused and the deploy's last step fails ([deployment](docs/deployment.md)).
- **`SITE.updated`** in `content/site.ts` is the content's review date, shown in the footer and as the home page's
  `lastmod`; move it when content changes.
- **A project's `updated`** in `content/projects.ts` is the day its case study last changed: its `lastmod` in the
  sitemap and its article's `dateModified`. Move it when that case study's copy, figures, tables or diagrams change
  (not for a reformat or refactor); the content tests hold `published` <= `updated` <= `SITE.updated`.

## Conventions

- No em dashes anywhere, in code, copy, docs or this file; the invariants test checks every tracked file.
- Comments explain why, not what, and do not narrate history; the changelog and git hold history.
- Conventional Commits under about 72 characters (`feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `chore`, `ci`,
  `content`). Update docs in the same commit as the behaviour, and add a `CHANGELOG.md` entry under `Unreleased` for
  anything visitors would notice.
- Workflows pin actions to a full commit SHA with a `# vX.Y.Z` comment, read Node from `.nvmrc`, and set
  `persist-credentials: false` unless the job pushes, and install with `npm ci --ignore-scripts`. The repository
  requires SHA pinning.
- Never `npm audit fix --force` in `frontend/`.
- `graphify-out/` is generated and gitignored; leave it out of searches and edits.

## Windows notes

- Stop Vite or the test server before `npm ci`, or it fails with `EPERM` after emptying `node_modules`.
- In Git Bash, prefix commands that pass `/`-paths as arguments with `MSYS_NO_PATHCONV=1`.
- Shell heredocs and `node -e` strings mangle backslashes; write files with an editor tool instead.
