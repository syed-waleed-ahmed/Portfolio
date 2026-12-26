# Frontend and Worker

The site at [www.syedwaleedahmed.me](https://www.syedwaleedahmed.me/) and its contact API, one npm project and one
Cloudflare Worker. See the [root README](../README.md) and [docs/](../docs/) for how it fits together.

```text
frontend/
├── src/
│   ├── content/        Facts as typed data: person, projects, experience, skills; en.ts and it.ts, all the words
│   ├── case-studies/   One page per project, prose, figures and diagrams; the Italian ones in it/
│   ├── assets/         demos/, the demo films in both languages; films/, what the scroll plays
│   ├── components/     home/, case-study/, layout/, ui/
│   ├── pages/          Home, 404; the Italian home page in it/
│   ├── shared/         The contact form's rules, imported by the page and the Worker
│   ├── styles/         Tokens and global CSS; one stylesheet for every page
│   ├── routes.ts       Every page in both languages, and its URL
│   ├── meta.ts         Each page's title, description, dates and social card
│   ├── head.ts         Each page's <head> and structured data
│   ├── Page.tsx        The frame every page shares: dock, footer, background, in-page links
│   ├── main.tsx        Loads the page's own chunk and language, then hydrates the prerendered page
│   ├── later.ts        Loads what moves on a page once the page is up, and says whether a finger scrolls it
│   ├── startOver.ts    Asks once more for a script that did not load
│   ├── stayCurrent.ts  Replaces a page left open once the site has changed
│   └── entry-server.tsx  Renders every page at build time
├── worker/             The contact API, its Turnstile check and rate limiter, and byte ranges for the videos, with tests
├── public/             Copied as is: font, images, favicons, _headers, robots.txt, sw.js, the IndexNow key, and the
│                       two scripts that run before a page is drawn: before.js and opening.js
├── scripts/            prerender.mjs (pages, preloads, sitemap, redirects, security.txt), verify-deploy.mjs, host-files.mjs, indexnow.ts;
│                       install-browser.sh for CI; gen-demos.mjs and demos/ make the demo films
├── test/               Content, translation and logic tests, and the deploy check's
├── e2e/                Playwright and axe suite, and the server that applies the real headers
├── wrangler.jsonc      The Worker, its assets, its Durable Object and its domains
└── .size-limit.js      Size budgets, read from the built pages
```

Wrangler is not a dependency here: it is installed from [`../deploy/`](../deploy/), which holds its manifest and
lockfile and nothing else. Commands are listed in [docs/development.md](../docs/development.md).
