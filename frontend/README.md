# Frontend and Worker

The site at [www.syedwaleedahmed.me](https://www.syedwaleedahmed.me/) and its contact API, one npm project and one
Cloudflare Worker. See the [root README](../README.md) and [docs/](../docs/) for how it fits together.

```text
frontend/
├── src/
│   ├── content/        Facts as typed data: person, projects, experience, skills
│   ├── case-studies/   One page per project, prose and diagrams
│   ├── assets/         Case study screenshots, AVIF and WebP at four widths, and the demo videos
│   ├── components/     home/, case-study/, layout/, ui/
│   ├── pages/          Home, 404
│   ├── shared/         The contact form's rules, imported by the page and the Worker
│   ├── styles/         Tokens and global CSS; one stylesheet for every page
│   ├── routes.ts       Every page, its URL and metadata
│   ├── head.ts         Each page's <head> and structured data
│   ├── Page.tsx        The frame every page shares: header, footer, in-page links
│   ├── main.tsx        Loads the page's own chunk, then hydrates the prerendered page
│   └── entry-server.tsx  Renders every page at build time
├── worker/             The contact API, its Turnstile check and rate limiter, and byte ranges for the videos, with tests
├── public/             Copied as is: font, images, favicons, _headers, robots.txt, sw.js, the IndexNow key
├── scripts/            prerender.mjs (pages, preloads, sitemap, redirects, security.txt), verify-deploy.mjs, host-files.mjs, indexnow.ts
├── test/               Content and logic tests
├── e2e/                Playwright and axe suite, and the server that applies the real headers
├── wrangler.jsonc      The Worker, its assets, its Durable Object and its domains
└── .size-limit.js      Size budgets, read from the built pages
```

Wrangler is not a dependency here: it is installed from [`../deploy/`](../deploy/), which holds its manifest and
lockfile and nothing else. Commands are listed in [docs/development.md](../docs/development.md).
