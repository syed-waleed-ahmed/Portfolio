# Contributing

This repository is the source of my personal site, [syedwaleedahmed.me](https://syedwaleedahmed.me). The code is
open and the content is mine, so a useful contribution here looks different from one to a library. By taking part,
you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## What is welcome

- **Bug reports**: broken layout, a console error, a form that misbehaves, on any browser or device. Use the
  [bug report form](https://github.com/syed-waleed-ahmed/Portfolio/issues/new?template=bug_report.yml).
- **Accessibility problems**: anything that gets in the way of a keyboard, screen reader, zoom or forced-colours
  user. They are bugs, and are treated as such.
- **Typos and broken links**: report them, or fix them in a small pull request.
- **Small fixes** to a bug, to accessibility or performance, or to the docs, with the checks below passing.

## What is not

- **Content changes.** The projects, experience, skills, figures and links describe one person and are checked
  against sources outside this repository. A pull request that changes what the copy says will be closed; if
  something looks wrong, open an issue instead.
- **Redesigns and new frameworks.** The design is deliberate ([docs/design.md](docs/design.md)), and the site uses
  no CSS framework, animation library or UI kit by choice. Open an issue before proposing a new dependency.

Forking it for your own site is fine under the MIT licence: replace the content in `frontend/src/content/`, the case
studies in `frontend/src/case-studies/` and the images in `frontend/public/`.

## Setup and checks

Node 24 (see `.nvmrc`). From the repository root:

```bash
npm run install:all
npm run dev          # the site on http://localhost:5173
npm run dev:api      # optional: the contact API on :8787 (wrangler dev)
```

Every change needs `npm run lint`, `npm run typecheck` and `npm test`. A change to anything rendered also needs
`npm run build` and `npm run test:e2e`, and a new dependency or a change to what a page loads needs `npm run size`
in `frontend/` after a build. CI runs all of them. [docs/development.md](docs/development.md) has the details.

## House rules

- No em dashes in any file: the invariants test fails on one.
- Colours only through the roles in `frontend/src/styles/tokens.css`, and no `style` attributes or inline scripts:
  the content security policy allows neither.
- Commits follow Conventional Commits (`fix`, `feat`, `docs`, `content` and so on). Update the docs in the same pull
  request as the behaviour, and add a `CHANGELOG.md` entry under `Unreleased` for anything visitors would notice.

## Security

Do not report a vulnerability in a public issue or pull request. Follow [SECURITY.md](SECURITY.md) instead.
