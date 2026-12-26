# Contributing

This is the source of a personal site. Bug reports, and fixes for accessibility, performance or the
tooling, are welcome. The content is personal, so changes to it are not. You are welcome to adapt the
code for your own site, as the [license](README.md#license) says.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report a vulnerability
privately, as [SECURITY.md](SECURITY.md) describes.

## Reporting a problem

[Open a bug report](https://github.com/syed-waleed-ahmed/Portfolio/issues/new/choose) with the page, the browser, and what you expected.
Please open an issue before a larger change, so that we can agree on it first.

## Development setup

Node 24, as `.nvmrc` says.

```bash
npm run install:all
npm run dev
```

[docs/development.md](docs/development.md) covers the contact API, the commands and troubleshooting.

## Checks

```bash
npm run build                             # lint, types, tests and the repository invariants, then the build
npm run test:e2e -- --project=chromium    # browser tests against that build
```

The browser tests need Playwright's browsers, which [Tests](docs/development.md#tests) says how to install, with the
commands for the other two engines.

CI runs the same checks in Chromium, Firefox and WebKit, and adds size budgets and a scan for secrets.

## Pull requests

- One topic for each pull request, on a branch from `main`, with a short subject in the imperative.
- A bug fix comes with a test that fails without it.
- The page has to work without JavaScript, with the keyboard, at a width of 320px, in both themes, in English and
  Italian, and stay still for a visitor who asks for less motion.
- Update `docs/` and `CHANGELOG.md` when behaviour changes.

A pull request is merged when CI passes, and the site is deployed from `main` right after.
