# Syed Waleed Ahmed: portfolio

The source of [www.syedwaleedahmed.me](https://www.syedwaleedahmed.me/): who I am, what I have built, and a case study for
each project with a film of it in use, its architecture, how it was evaluated, and what it does not do yet. In English and
in [Italian](https://www.syedwaleedahmed.me/it/).

[![CI](https://github.com/syed-waleed-ahmed/Portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/syed-waleed-ahmed/Portfolio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Live site](https://www.syedwaleedahmed.me/) · [Documentation](#documentation) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

[![The first screen of the site: the greeting "hi, I'm Syed Waleed Ahmed, AI Software Engineer.", the line "I build LLM applications and the backend systems that keep them reliable.", and a portrait set in the words of the projects, with lines of code typing themselves out behind it](.github/social-preview.png)](https://www.syedwaleedahmed.me/)

## The case studies

Each page can be read by somebody who has never programmed: what the project is, how to use it, how it works, whether it
does, and what it cannot do. What an engineer wants to know is folded into the part it belongs to.

| Project | What it shows |
|---|---|
| [RemindrAI](https://www.syedwaleedahmed.me/work/remindrai/) | My MSc thesis: a multi-tenant reminder service AI assistants embed, with retry-safe delivery, four-depth tenant isolation and a 92-case agent evaluation |
| [Self-Correcting RAG](https://www.syedwaleedahmed.me/work/self-correcting-rag/) | Hybrid retrieval with a relevance filter and a grounding check, and an evaluation that found the correction loop did not pay off |
| [LLM-as-Judge](https://www.syedwaleedahmed.me/work/llm-as-judge/) | An evaluation library on PyPI, and what a first check against human votes does and does not show |
| [FastAPI Niche Assistant](https://www.syedwaleedahmed.me/work/fastapi-niche-assistant/) | A LoRA fine-tune served on CPU, with a paired comparison against its own base model |
| [AI Workflow Assistant](https://www.syedwaleedahmed.me/work/ai-workflow-assistant/) | A spreadsheet analyst where no model-written code runs, and figures in its findings are checked, with untraced ones flagged |
| [Multi-Agent Research Team](https://www.syedwaleedahmed.me/work/multi-agent-research-team/) | A three-stage agent pipeline built to survive free-tier rate limits, and an evaluation that found no gain over a single agent |

## How the site works

```mermaid
flowchart LR
  browser["Browser"]
  pages["Cloudflare<br/>prerendered pages from frontend/dist,<br/>strict security headers"]
  worker["Worker<br/>validate, check, limit, send"]
  limits[("Durable Objects<br/>one per client,<br/>one for the day's total")]
  resend["Resend"]
  inbox["Inbox"]
  browser -- "a page" --> pages
  browser -- "POST /api/contact" --> worker
  worker --> limits
  worker --> resend --> inbox
```

- **Prerendered, then hydrated.** Every page, including each case study, is an HTML file written at build time
  from React components, so it reads fully without JavaScript. The browser hydrates the same tree.
- **Two languages.** Every page exists in English and in Italian, and opens in the one the visitor's browser asks
  for, with a switch to the other. The Italian content has the type of the English one, so a phrase that is missing
  does not compile, and a test compares the figures of the two.
- **Facts stated once.** Experience, projects and skills are typed data in `frontend/src/content/`; the pages, the
  structured data and the sitemap all read them.
- **Motion that is code.** The background and the portrait are drawn by small WebGL2 shaders, the first in the letters
  of its own source, and as the page opens that code rushes together and is the portrait. There is no animation library.
  With a mouse the scroll is the clock: it plays the scenes between the sections, writes the lines, and changes the
  page's colour from one part to the next, forwards and backwards. A finger throws the page faster than a script can
  follow, so on a phone the same scenes play by themselves and nothing hangs on the scroll. Apart from
  a blinking caret nothing moves by itself for more than five seconds, the opening film included, and a visitor who asked
  their system for less motion gets the finished picture.
- **One bar of glass.** Every way round the site is in it, at the foot of the window, and it goes by the rules of a
  phone's own: small while the page is read, whole again on the way up, always in the middle, and with a lens on the
  part being read that can be drawn along by hand. A press in it is one smooth movement to the part, however far
  that is.
- **Films made by a script.** Each case study has a silent film of about half a minute, in both languages, made from a
  recording of the project in use; the private one is drawn. The script writes the words, so a correction is a new run
  and not a new cut.
- **The contact form posts to the site's own origin.** A Cloudflare Worker validates it with the same module the
  form uses, checks with Cloudflare Turnstile that a person sent it, rate-limits per client and per day with Durable
  Objects, and sends it through Resend. Sending needs JavaScript, for the Turnstile check; everything else reads
  without it.
- **No cookies and no tracking.** Page views are counted by Cloudflare Web Analytics, and near the form Turnstile's
  widget loads; those are the only requests to another host, under a Content Security Policy with no inline code. The
  browser remembers a chosen language or theme, and nothing about it is sent anywhere.

The reasons, the trade-offs and the alternatives are in [docs/architecture.md](docs/architecture.md).

| | |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite 8, plain CSS in cascade layers, WebGL2 |
| API | A Cloudflare Worker with a SQLite-backed Durable Object, Resend's REST API |
| Quality | ESLint, `tsc`, Node's test runner, Playwright with axe-core, size budgets |
| Demo films | Drawn on a canvas and encoded with WebCodecs, by `frontend/scripts/gen-demos.mjs` |
| Delivery | GitHub Actions, Cloudflare Workers, Dependabot, gitleaks |

## Running it

Node 24 (see `.nvmrc`).

```bash
git clone https://github.com/syed-waleed-ahmed/Portfolio.git
cd Portfolio
npm run install:all
npm run dev          # the site on http://localhost:5173
npm run dev:api      # optional: the contact API on :8787 (run npm ci --prefix deploy once first)
```

| Command | |
|---|---|
| `npm run lint` and `npm run typecheck` | ESLint and TypeScript |
| `npm test` | Content, translation, routing and Worker tests, then the repository invariants |
| `npm run build` | The checks above, then build and prerender into `frontend/dist` |
| `npm run test:e2e -- --project=chromium` | Browser tests against the build, under its production headers |

More in [docs/development.md](docs/development.md).

## Quality checks

On every pull request and push to `main`, CI runs lint, the type check, the unit and Worker tests, invariants (7:1
text contrast in both themes, a strict CSP, pinned actions and packages, the deploy configuration), a build, size
budgets, `npm audit`, the browser suite in Chromium, Firefox and WebKit (axe in light and dark on every page, layout
from 280 to 2560px, both languages, the page under a finger, the scenes, the films, the form and print) and gitleaks
over the full history. The site deploys only after all of it passes; each deploy is checked against the live origin and
taken back if it fails there, then IndexNow is told which pages it changed.

Between deploys, a daily check reads the home page, the contact API's health, the date the domain's registration ends
and the DNSSEC-validated DNS records that mail, certificates and Search Console rest on. Details in
[docs/deployment.md](docs/deployment.md).

## Documentation

| | |
|---|---|
| [Architecture](docs/architecture.md) | Rendering, languages, motion, content, the contact API, security, decisions |
| [Development](docs/development.md) | Setup, editing content, tests, troubleshooting |
| [Deployment](docs/deployment.md) | The deploy pipeline, secrets, domain and DNS, daily checks, releases |
| [Design](docs/design.md) | Direction, colour, type, layout, motion, accessibility, how the images and films are made |
| [Changelog](CHANGELOG.md) | Releases |

## Contributing

Bug reports and accessibility or performance fixes are welcome as issues or pull requests; the content is personal,
so content changes are not. [CONTRIBUTING.md](CONTRIBUTING.md) has the setup and the checks, and everyone follows the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Report a vulnerability privately, as [SECURITY.md](SECURITY.md) describes.

## License

MIT, see [LICENSE](LICENSE). You are welcome to adapt it for your own site; replace the content in
`frontend/src/content/`, the case studies in `frontend/src/case-studies/`, the films in `frontend/src/assets/` and the
images in `frontend/public/`. The font, Hanken Grotesk, has the
[SIL Open Font License](frontend/public/fonts/OFL-hanken-grotesk.txt).
