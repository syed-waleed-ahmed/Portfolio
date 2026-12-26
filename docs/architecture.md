# Architecture

The site is a set of prerendered pages served as static files by Cloudflare,
plus one small Worker that receives the contact form, serves the videos
in byte ranges and answers a path that matches no file. There is no database,
no login and no cookie.

```text
Browser ──> Cloudflare (static assets from frontend/dist, with _headers)
   │
   ├── POST /api/contact ──> Worker (frontend/worker) ──> Resend ──> inbox
   │                           ├── Turnstile siteverify (is the token a person's?)
   │                           └── ContactLimiter (Durable Object, one per client and one for all)
   │
   ├── GET /assets/*.webm ──> Worker ──> static assets (the part the player asked for)
   │
   ├── a path with no file ──> Worker ──> the 404 page, which no browser keeps
   │
   ├── near the form ──> Cloudflare Turnstile widget (earns the token)
   │
   └── page view ──> Cloudflare Web Analytics (no cookie, no identifier)
```

## Repository layout

```text
frontend/
  src/
    content/       Facts as typed data: person, projects, experience, skills;
                   en.ts and it.ts, all the words of the site
    case-studies/  One TSX file per project, its page's prose and diagrams; it/ has the Italian ones
    assets/        demos/, the demo films in two languages; films/, what the scroll plays
    components/    home/, case-study/, layout/, ui/
    pages/         Home, 404; it/ has the Italian home page
    shared/        Code the page and the Worker both import (the form's rules)
    styles/        Tokens, base, layout, components, print; one stylesheet
    routes.ts      Every page in both languages, and its URL
    meta.ts        Each page's title, description, dates and social card
    head.ts        Each page's <head> and structured data
    stayCurrent.ts Replaces a page left open once the site has changed
  worker/          The contact API, its Turnstile check and rate limiter, and the videos' byte ranges, with tests
  scripts/         prerender.mjs, verify-deploy.mjs, host-files.mjs, indexnow.ts;
                   install-browser.sh for CI; gen-demos.mjs and demos/ make the demo films
  public/          Copied as is; before.js and opening.js run before a page is drawn
  test/            Content, translation and logic tests (Node's runner)
  e2e/             Browser tests (Playwright and axe) and the test server
deploy/            Wrangler's manifest and lockfile, and nothing else
test/              Repository invariants
scripts/           The social cards' generator, the picture GitHub shows, and the release-notes formatter
docs/              This file, development, deployment, design
```

## Rendering

`npm run build` runs three steps:

1. `vite build` compiles the client bundle.
2. `vite build --ssr src/entry-server.tsx` compiles a Node bundle that renders
   every entry in `PAGES` (from `routes.ts`) to HTML, with its `<head>`.
3. `scripts/prerender.mjs` writes each page into `dist/` (`/` to
   `index.html`, `/it/work/remindrai/` to `it/work/remindrai/index.html`, the
   404 pages to `404.html` and `it/404.html`) and generates `sitemap.xml` from
   the same list. From
   Vite's manifest it adds a `modulepreload` link for each chunk the page will
   load beyond the entry's, then deletes the manifest, and it moves the
   stylesheet ahead of the first script, which the transition from page to page
   needs in Chromium. It also writes
   `_redirects`, a permanent redirect for each page asked for without its
   trailing slash (the host's own is a 307) and for each address in `RETIRED`
   (`routes.ts`), which lists the pages the site no longer has and where each
   leads now.

In the browser, `main.tsx` matches the URL to a route, loads that page's body,
which is a chunk of its own (the home page, each case study, 404), and
hydrates. An Italian page also loads its words, a chunk the English pages do
not ask for. A page never downloads another page's code, and because the chunk is
preloaded the wait costs no extra round trip. If the chunk does not load,
`startOver.ts` asks for the page's scripts once more, past the browser's
cache, and reloads the page once they are there
([deployment](deployment.md#caching)). Navigation between pages is
ordinary links: there is no client-side router, because every page is already
a file.

Everything is readable without JavaScript: what a case study folds away is a
native `<details>`, and a scene stands finished. Scripts add
the form's inline validation and status messages, the mark on the section being
read, all [motion](#motion), and a clean address bar: links within a page are
ordinary fragment links, and once the script loads,
`components/layout/InPageLinks.tsx` scrolls to and focuses the target without
writing the fragment into the address, and removes one an address arrives
with. Sending the form is the one thing that needs the script: the Turnstile
check that proves a person is sending it runs in the browser. A native post
before hydration still reaches the Worker, which answers it with a plain page
that says so and gives the email address.

The form can be filled in before hydration, and a browser can put its text
back after it, so its fields are uncontrolled: they hold their own text, and
the script reads them for the count and for the send.

Render output must be identical at build time and in the browser: nothing a page
prints depends on the device or on the day.

## Languages

Every page exists twice: in English at its own address, and in Italian at the
same address under `/it/`. `LOCALES` and `PAGES` in `routes.ts` make both, so
the prerender, the sitemap and the tests cannot know one without the other.

- **The words** are in `content/en.ts` and `content/it.ts`. `Content`, the type
  of the first, is the type of the second, so a phrase added in English does
  not compile until it is there in Italian. The Italian file holds only
  sentences: slugs, links, dates in ISO form and pictures come from the English
  facts. Components read the page's words through `useContent`. The two long
  texts, the About story and the case studies, are a component for each
  language.
- **The figures** are held together by `test/italian.test.ts`: each case study
  has the same numbers, links and sections in both languages, and so has every
  sentence in the content.
- **Which one opens.** `public/before.js` runs in the head of every page,
  before anything is drawn. On an English one it moves on to the Italian page if the visitor
  chose Italian here, or, before any choice, if Italian comes before English
  among the languages their browser asks for. An Italian page never moves on,
  so a link to one stays what it is, and neither does a page the browser's Back
  or Forward brings. The switch in the dock writes the choice
  to `localStorage`. It is done in the browser because the host serves files
  and the pages are the same for every visitor; an inline script would do the
  same without a request, but the CSP allows none.
- **Search engines** get `hreflang` links in the head and in the sitemap, with
  English as `x-default`, and each page's own `lang`, `og:locale` and
  `inLanguage`.

## Motion

What moves is listed in [design](design.md#motion). In code:

- Each large piece is a module without React and a component that loads it after
  the page is up, with a dynamic import, and stops it when it unmounts
  (`src/later.ts`). None of it is in the scripts a page waits for, and a page where
  the import fails is the page without the movement. In `components/home/` these
  are `brew.ts`, `tokenPortrait.ts`, `caret.ts`, `follow.ts`, `respect.ts` and
  `depart.ts`; in `components/ui/` `wall.ts`, `discover.ts`, `travel.ts`,
  `play.ts`, `reel.ts` and `glass.ts`; in `components/layout/` `flow.ts`,
  `turn.ts`, `lens.ts`, `near.ts`, `fold.ts`, `pace.ts` and `pointer.ts`. The small ones, the
  projects' scenes in characters, the cup and the headings, are part of the page's
  own scripts.
- What follows the scroll goes by one clock (`whenMoved` in `components/ui/moved.ts`),
  at most once a frame, and only when the page has moved or changed its size. In
  each frame all of it first looks where things are and only then draws: a look
  between two drawings makes the browser lay the page out again, and with a dozen
  scenes on a page that was most of the time a frame has. A look that finds nothing
  new draws nothing, and nothing keeps a loop running at rest. What moves something the
  others look for goes before them (`first`): that is the scene coming to its place.
- The same module turns the browser's scroll anchoring off from the first scroll
  on, until the window changes its width: Safari and Firefox hold on to what moves
  with the scroll, and pushed the page about by as much. A change of its height
  alone does not count, for a phone's browser takes its bars away and brings them
  back as the page moves.
- Under a finger (`byFinger` in `src/later.ts`) none of it follows the scroll,
  because a phone scrolls the page on a thread of its own and a script comes after
  it. One loop in `follow.ts` moves a scene, whether it plays by the clock, is wound back
  or follows the finger, and tells its film with a `goes` event; two
  IntersectionObservers begin it and set it back. `play.ts` fetches the films of the
  page one after another from the first scroll on, and prepares them in steps while
  nothing moves, or after 100 ms a step if the film is wanted by then (`data-soon` is
  what a scene waits for, `data-live` says that the film is drawn).
  `caret.ts` writes a line to its end, `travel.ts` lets the caret of the stop itself
  fall, which moves with the page, `turn.ts` shows the second ground as a sheet
  behind the page instead of colouring the root element, `flow.ts` is away as soon as
  the page has left its top, and `pace.ts` is not loaded. The stylesheet asks the
  same question, `(pointer: coarse)`, before it pins a scene, so the page has its
  length before any script runs there too.
- A scene is a `Stage`. `follow.ts` measures how far the scroll has brought it and
  writes that as `--go` on `.stage__scene`, not on the line over it, whose letters would
  be styled again in every frame; its stylesheet does the rest. The height it is
  pinned for is in `Stage.css` alone, so the page has its length before any script
  runs; the script takes the pin away again where the scene does not fit. A pin holds
  from one moment to the next, so `follow.ts` lays the scene a little lower as it comes
  and a little higher as it goes (`drifts`), by the way of something that slows down to
  a stand and speeds up again.
- A link of the dock is gone to by `components/layout/glide.ts`, which is part of the
  page's own scripts, so that the first press is not waited for. It says in `way`
  (`moved.ts`) that the page is on its way, and how far it still has to go: what
  follows the scroll leaves out the scenes between, the ground goes straight from the
  one it was on to the one it comes to, and what is heavy, such as the making of a
  film, waits (`free` in `moved.ts`).
- What a browser draws for the first time it may have to prepare a program for on the
  graphics card, and the page stands still for as long. The dock is therefore drawn
  with plain colours and shadows, what is turned in a scene has bars and no gradient,
  a demo film's picture is clipped round and not given a radius, and `gl.ts` has its programs compiled beside the
  page where the browser can do that (`KHR_parallel_shader_compile`).
- A scene's film is an image and not a video, because no browser is good at going
  to any picture of a video at once, forwards and backwards. `reel.ts` hands the whole
  strip to the graphics card, in slices and as one channel, and draws the picture the
  scroll asks for, in letters.
- There is one caret on a page (`travel.ts`): each stop registers itself with a caret
  of its own, and the last one the reader has passed is where it goes. The whole fall is
  one animation told to the browser as it begins (`data-comes` until it lands), so it
  needs no script on the way and is the same at any number of pictures a second. What
  comes loose from it lies in a strip of its own (`.air`), which clips at the sides, so
  it never widens the page. While `way` says that the page leaves out what is between,
  it waits, and sets out when the part is nearly there.
- A line has two places: the one the scroll asks for and the one the caret has
  written it to (`caret.ts`). While they differ the line is marked `data-writes`, by
  which the wheel knows to go slower. It asks once where the caret stands beside each
  letter, and again when the window is turned or the font has come; a line waits until
  the caret has landed.
- The WebGL2 ones share `components/ui/gl.ts`: the program, the sheet of glyphs
  and a colour read from the tokens, so both themes work without a colour in the
  code.
- The theme is the `data-theme` attribute of the root element. `public/before.js`
  sets it before anything is drawn, from the visitor's choice in `localStorage`
  or from their system, and `components/layout/turn.ts` changes it. Without
  JavaScript the stylesheet follows the system by itself. The same module finds
  how far the page is between two sections (the elements with `data-turn`),
  colours the root element, and says so in a `turned` event, which all that is drawn
  on a canvas and the pointer listen to. The dock's lens asks it the same
  question (`passage`), so the bar, the colours and the page are one movement.
- The opening film is markup and CSS, and `brew.ts` works out every moment of it up to
  the opening from the time alone. It says when it is about to open onto the page, or that it was cut
  short (`leaving` in `components/home/handover.ts`), and the portrait and the
  background wait for it. A page without the film waits for nothing.
- The portrait and the background are two canvases with one clock. The portrait keeps
  it (`rush` in `components/ui/rush.ts`), and both shaders work out from it, with the
  same function, how far each line of code still is from its place in the picture. A
  `rushes` event wakes the background, which may be at rest by then.
- The dock's glass is a `backdrop-filter`, which sees the page only as long as nothing
  between the two makes a picture of its own. A `view-transition-name` does, so the
  dock has one only while a page is changing (`data-turns`, `public/before.js`).
- The wheel is the one input the site takes over (`pace.ts`), and only that: it
  leaves alone a wheel that zooms, goes sideways or is over something that scrolls
  itself, and lets go as soon as anything else moves the page.
- Whether the film plays is decided in `public/opening.js`, in the head, so the
  page neither flashes nor scrolls first. It marks the root element, which the
  stylesheet reads, and takes the mark away after six seconds should the page's
  own script never come.
- One page gives way to the next with the browser's own cross-document view
  transition (`styles/base.css`). Which way it goes is known only as the new page is
  about to be shown, so `public/before.js` listens for `pagereveal`, compares the two
  addresses and marks the root element with `data-goes`. Which project comes before
  which it reads from the page's own `<link rel="prev">` and `<link rel="next">`, which
  `src/head.ts` writes in the order of `content/projects.ts`. The same file makes a promise,
  `settled`, that is kept once the slide is over, and `main.tsx` waits for it before it
  makes the page live: done during the slide, that work took frames out of it. Going
  back, most browsers bring the page back as it was left, script and all.

## Search engines

Each page's `<head>` comes from `head.ts`, with its title and description
from `metaFor` in `meta.ts`; on the home page both lead with the name, and
the page's heading gives the name in full, with the role, right after the
greeting. An
indexable page has a canonical link to its `www` address and Open Graph tags
with a 1200x630 social card, named by `metaFor` and drawn by
`scripts/gen-og-card.mjs`: a case study's own,
`public/images/og/<slug>.png`, with its title and subtitle, which its
`TechArticle` also names as its `image`; for the other pages the site's,
`public/images/og-card.png`. The content tests check that each card exists
at that size and that no card is left without a case study. The 404 page has
`noindex` instead and no structured data.

The structured data is one JSON-LD `@graph` per page. It ships as a
`<script type="application/ld+json">` element, which the browser does not
run, so the CSP's `script-src` has nothing to block.

| Page | Nodes |
|---|---|
| Home | `Person`, `WebSite`, `ProfilePage` whose main entity is the person, `ItemList` of the case studies |
| Case study | `TechArticle` whose author and publisher is the person, `BreadcrumbList`, `Person`, `WebSite` |

The person is one node, `/#person`, written the same on every page, so each
page's references resolve within that page. Its `alternateName` is
`PERSON.alternateNames` in `site.ts`, shorter forms of the name and nothing
else; `knowsAbout` is the fields the case studies show and every skill listed
as shown; `sameAs` names the LinkedIn, GitHub and Hugging Face profiles, and
every link a page draws to one of them carries `rel="me"` beside `noopener`
and `noreferrer` (`ExternalLink` joins a `rel` it is given to its own). A
case study's `datePublished` is `published` in `projects.ts`, the day it went
live, and its `dateModified` is `updated`, the day what it says last changed;
the `ProfilePage`'s `dateModified` is `SITE.updated`, because the home page
summarises every project. Both come through `metaFor`'s `updated`. The content
tests check each graph's shape, that every `@id` it points to is defined on
the same page, that the person is identical everywhere, that the other names
use only words of the name, and that each page's dates are its own, in order:
`published`, `updated`, `SITE.updated`.

Headings keep their parts apart as text: where a title and its subtitle are
spans in a grid, a space between them is not drawn but stops the heading
reading as one run-on word. `robots.txt` allows everything, states with a
`Content-Signal` line that the pages may be used for search and for answers
in AI tools, and names the sitemap, which lists every indexable page with the
day its own content last changed as `lastmod`: a case study's `updated`, and
`SITE.updated` for the home page. A search engine then recrawls the case
study that changed, not all of them.
Google Search Console and Bing Webmaster Tools read that sitemap for the `www` address,
and after each deploy IndexNow is sent the pages whose `lastmod` moved
([deployment](deployment.md#search-and-analytics)).

## Content

Facts live once, in `src/content/`:

- `site.ts`: the person, links, work authorisation, languages and the
  sections of the home page.
- `projects.ts`: each project's plain sentence, summary, pipeline, stack and
  links, and its measured result with the caveat attached. The decision worth
  asking about, also there, is shown only as words of the portrait.
- `experience.ts`: roles in the words of the current CVs, and education, with the
  AWS courses the CVs list.
- `skills.ts`: skills the work shows, and skills only familiar from
  coursework or a traineeship.
- `en.ts`: the facts above and every other word of the interface, in one
  object; `it.ts`: the same object in Italian ([Languages](#languages)).

These modules use relative `.ts` imports so Node can load them with type
stripping: the content tests, the prerender and the structured data all read
the same objects. A case study's prose is in its TSX file, which fills the parts
`components/case-study/CaseStudy.tsx` asks for ([design](design.md#the-case-studies))
and holds its diagrams as data (`components/case-study/Diagram.tsx` draws them).
The words of the scenes are in `en.ts` and `it.ts` with the rest.

## The contact API

`POST /api/contact`, same origin, handled by `worker/contact.ts`.

| | |
|---|---|
| Body | JSON `{ name, email, subject, message, website, "cf-turnstile-response" }`, or the same fields form-encoded when the page posts before its script loads. 64 KB at most, which holds the longest message the fields allow in any script, with the longest token; a longer body is refused as it is read, not after. |
| Turnstile | The token the widget earned, up to 2,048 characters, checked once with Cloudflare's siteverify with the secret and the client's address. It must pass, and name this host and the action `contact`. Cloudflare's test keys pass only on `localhost`. |
| Rules | From `src/shared/contact.ts`, which the form imports too: every field required and trimmed; name and email up to 100 characters, subject 200, message 5,000, which the form counts under the message as it is typed. An address is refused if it holds control or invisible characters, unpaired surrogates, or the brackets, quotes and separators that could carry a display name or a second address into the reply. |
| Rate limit | 5 per client per 15 minutes. The client is the `CF-Connecting-IP` address, or its /56 for IPv6. |
| Daily cap | 50 messages a day from every client together, counted only when a message is about to be sent. Each address has its own five, so this is what stops a sender who has many. |
| Honeypot | A `website` field holding anything but empty text gets the same 200 a real send gets, and nothing is sent. |

| Status | When |
|---|---|
| 200 `{ "ok": true }` | Sent, or caught by the honeypot |
| 400 `{ ok: false, error, field? }` | Invalid input or malformed JSON |
| 403 | An `Origin` header from another site, or a Turnstile token that is missing, too long or not vouched for |
| 405, 415, 413 | Wrong method, content type, or size |
| 429 | Over the limit, with `Retry-After` |
| 502 | Resend refused, could not be reached, or did not answer in 10 seconds |
| 503 | The mail or Turnstile secret is not set, siteverify or the rate limiter could not answer, or the day's cap is reached (with `Retry-After`) |
| 500 | Anything else; no detail is returned |

`GET /api/health` answers `{ status: "ok", mailer, turnstile }`, each
`"configured"` or `"missing"`, and is what the deploy verification reads. Any
other path under `/api/` answers 404, with the same API headers.

The order is parse, validate, Turnstile, limit, honeypot, cap, send: a body
that cannot be parsed or does not validate costs no quota and spends no token,
so a visitor fixing a typo is never locked out; a script without a person
behind it is refused before it uses anyone's quota; and a trapped message uses
none of the day's allowance. If siteverify or the limiter cannot answer, the
API answers 503 and sends nothing. The limiter is a Durable Object per client,
and one more for everyone, each holding only the times of recent submissions,
deleted by an alarm when the window passes. Logs record events
(`contact.sent`, `contact.turnstile_failed`, `contact.rate_limited`,
`contact.capped`), never what a visitor typed.

A message reaches the inbox once. If Resend's answer comes too late the visitor
is told that the send failed and sends it again, so each send carries an
`Idempotency-Key` made from the message itself, and Resend delivers the same one
only once in 24 hours.

On the page, `components/home/useTurnstile.ts` loads Cloudflare's script
once the form is within 400 pixels of the screen, puts the widget above the
send button, where it shows itself only if it asks the visitor for something
(as wide as the form, or compact where that is under 300 pixels), and hands
the token to the send. Each send waits up to 8 seconds for a check still
running, says so if the widget needs a click or could not load, and asks for
a new token afterwards, because a token passes siteverify once.

In front of the Worker, a Cloudflare rate limiting rule answers 429 to an
address that sends more than 20 requests in 10 seconds to a path under
`/api/` ([deployment](deployment.md#domain)). That answer is Cloudflare's,
not the API's JSON; the form treats it as it treats any 429.

## Videos

Each case study carries a silent film of its project in use, in the page's
language: `src/assets/demos/<slug>.webm`, and `<slug>.it.webm` on the Italian
page. `Demo` in `components/case-study/Figure.tsx` shows it. The
page holds only its poster, as a link to the file, and a click puts the
player in the link's place. A `<video preload="none">` from the start would
be simpler, but that attribute is a hint: the browser suite caught WebKit
fetching the whole recording in spite of it. Without JavaScript the link
opens the file.

The films are made by `scripts/gen-demos.mjs`, five from recordings of the real
projects and RemindrAI's drawn, because it is private;
[design](design.md#demo-films) says what is in them and how to make one again.

Cloudflare answers a `Range` request for a static asset with the whole file
and a 200. Safari does not play a video from such a server, and other
browsers cannot jump ahead in one, so `wrangler.jsonc` sends `/assets/*.webm` to the Worker first.
`worker/media.ts` reads the file through the assets binding, which keeps its
headers, and answers 206 with the part asked for, or 416 past the end.
`verify-deploy.mjs` asks the live site for a range after each deploy.

## Security and privacy

- **Content Security Policy:** `default-src 'self'` with no inline script or
  style anywhere, `frame-ancestors 'none'`. Beyond this origin it allows
  Cloudflare Web Analytics' script host and endpoint,
  `static.cloudflareinsights.com` in `script-src` and `cloudflareinsights.com`
  in `connect-src`, and Turnstile's, `challenges.cloudflare.com` in
  `script-src` and `frame-src`. The widget draws inside its frame, so
  `style-src 'self'` holds. The invariants test fails on an inline script in
  `index.html`, a `style` attribute in a component, or any other source in
  `script-src`, `frame-src`, `style-src` or `connect-src`.
- **Other headers** (`public/_headers`): HSTS, `nosniff`,
  `X-Frame-Options: DENY`, a strict referrer policy, `Cross-Origin-Opener-Policy`,
  and a permissions policy that denies camera, microphone and location. The
  Worker sets its own on API responses: `no-store`, `nosniff`,
  `default-src 'none'` and the same HSTS value, which the invariants test
  compares. The Cloudflare zone sets that value too, so the redirect from the
  bare domain to `www`, which neither of them writes, carries it as well.
- **No tracking:** no cookie and no identifier. The browser's own storage holds
  a few things that never leave it: the language and the theme, once the visitor
  has chosen one (`localStorage`), and, until the tab is closed, that the opening
  film has played or that the page has just replaced itself (`sessionStorage`).
  Cloudflare Web
  Analytics' beacon (`head.ts`) counts a page view with its address, referrer,
  browser, country and load timings, and keeps no state in the browser. Near
  the form, Turnstile's widget checks the visitor from signals such as the IP
  address and browser, and Cloudflare says it reads no page input. These are
  the only requests to another host. Both scripts are Cloudflare's and change
  without notice, so they carry no integrity hash; Cloudflare already serves
  every byte of the site. The browser suite answers the beacon with an empty
  module, so a run counts no view, and Turnstile with a stand-in that issues
  a token, and fails if a page sets a cookie or calls any other host.
- **Visitor data:** the page view and the Turnstile check above, and what the form sends. The Worker passes a message to
  Resend for delivery and stores none of it. The limiter holds the times of a
  client's recent submissions for 15 minutes, and the times of the day's sent
  messages with no address beside them. The Worker's log lines carry event
  names only, and Cloudflare's own per-request log, which would record the
  address and headers of every API call, is switched off in `wrangler.jsonc`.
  The form says this in brief in its Privacy note, a native popover opened
  from a link above its fields, so a change here changes that note too.
- **The form:** same-origin only, validated on both sides from one module,
  escaped for HTML and URL-encoded where an address becomes a `mailto:` link,
  with header fields flattened so a value cannot add a header.
- **Secrets:** the Resend key, the mail addresses and the Turnstile secret
  are Worker secrets, set with Wrangler; none is in the repository. The
  Turnstile site key in `src/shared/contact.ts` is public by design and works
  only on the site's address. CI runs gitleaks over the full
  history, with one allowance in `.gitleaks.toml` for the analytics token,
  which every page sends to its visitors anyway, and `npm audit` on what a
  visitor is sent and on Wrangler. GitHub itself refuses a push that holds a key it
  knows, and reads each pull request with CodeQL
  ([deployment](deployment.md#the-rules-on-main)).
- **Supply chain:** actions are pinned to commit SHAs, and both lockfiles
  pin every package by hash, from the npm registry alone; the invariants test
  holds both, and `npm audit signatures` checks the registry's own signature on
  each. Workflows may only read the repository and install without running
  install scripts, Wrangler runs from its own lockfile in `deploy/`, and the
  Cloudflare token is a secret of the `production` environment, which only a
  deploy from `main` can open, and reaches only the step that publishes and the
  one that takes a version back. Dependabot waits seven days before proposing a
  new release.
- **Monitoring:** `health.yml` runs once a day and emails the owner on a
  failure: the home page, the API's health, the date `security.txt` ends, the
  domain's expiry date and DS record from
  the registry, and the mail, CAA and verification records through a
  validating resolver, so a removed record or a broken DNSSEC chain is
  noticed before a visitor meets it
  ([deployment](deployment.md#domain)).
- **Reporting:** `SECURITY.md`, and `/.well-known/security.txt` (RFC 9116),
  which the prerender writes so its required expiry date moves forward with
  every deploy.

## Decisions

| Decision | Instead of | Why, and the cost |
|---|---|---|
| Keep React, Vite and a hand-written prerender | Moving to Astro or Next.js | The prerender is a short script and already gives static HTML per page; a framework migration would rewrite working code for little gain. The cost is that every page hydrates React: with its own chunk, a page loads 104 to 108 kB of gzipped script, and an Italian one 12 to 13 kB more for its words. |
| Strict TypeScript, version 6 | TypeScript 7 | typescript-eslint supports TypeScript below 6.1. Types replace several content tests, such as a project having exactly one kind of source. |
| The contact API in the site's Worker | Express on Render's free tier | Render slept after 15 minutes, so the first message waited up to a minute; it also needed CORS, a guessed proxy count for rate limiting and dashboard-only settings. The Worker has none of those. The cost is a one-time secret setup and a Durable Object for exact limits. |
| Each page's body as its own chunk, preloaded | One bundle with every page in it | A case study no longer downloads the home page's components. The cost is more, smaller files, and a build step that reads Vite's manifest to write the preload links. |
| A Durable Object for the rate limit | Cloudflare's rate-limiting binding | The binding counts per data centre over 10 or 60 seconds only. |
| A daily cap on sends, counted in the same Durable Object class | Per-client limits alone | A per-client limit is multiplied by every address a sender holds. The cost: a flood can use the day's allowance, and the form then points to the email address until a slot frees. |
| Cloudflare Turnstile on the form, checked before any quota | The honeypot and the limits alone; a puzzle CAPTCHA | The honeypot stops only bots that fill every input, and the cap still let a script with many addresses use the day's allowance and shut the form for real visitors. Turnstile sets no puzzle and asks only some visitors for a click, sets no cookie on this site, and is Cloudflare's, which already serves the site. Its script loads only near the form. The cost: sending needs JavaScript, one more script and frame from another host, and a Worker secret without which the form answers 503. |
| Wrangler from its own lockfile in `deploy/` | `npx wrangler@x` in the deploy step | That pinned one package and none of those beneath it, in the step that holds the deploy token, and nothing proposed updates. The cost is a second lockfile for Dependabot to keep. |
| Cloudflare Web Analytics, from a snippet in `head.ts` | Google Analytics behind a consent banner; no analytics at all | Google Analytics was the heaviest script on the page (179 kB), the only reason for cookies, and in the EU needs consent first, so it counts only those who accept. The beacon sets no cookie and needs no banner, and shows the pages read, where visitors came from and real load timings. Cloudflare's automatic setup does not reach pages the Worker's assets serve, hence the snippet. The cost is one script from another host, and less detail than Google's. |
| The 404 page from the Worker (`worker/notFound.ts`) | Cloudflare's own `404-page` handling | Cloudflare's answer takes the headers of the path that was asked for, so a script missing for the seconds of a deploy was remembered as missing for a year. The cost is one Worker request for each path that matches no file, out of the free plan's 100,000 a day that the form and the videos share. |
| Two prerendered languages, chosen by a script in the head | A redirect by `Accept-Language` in the Worker; one page that swaps its words | Every address stays a file that says one thing, for a reader, a cache and a search engine, and the pages stay outside the Worker's quota. The cost is one small script the browser waits for, twice as many pages, and a translation to keep: the types and a test hold the words and the figures together, not the wording. |
| Motion written in WebGL2, CSS and the Web Animations API | An animation library | A drawing can be made of the page's own words, follows the theme and the pointer, and costs 1 to 6 kB, loaded after the page. The cost is shader code to maintain, and pictures that only a browser with WebGL2 shows. |
| A film that covers the home page for five seconds | A page that is there at once | It is the first thing a visitor remembers, and it introduces the caret that leads through the page. The cost is five seconds before the text, once in a tab; Escape ends it, and it does not play for a visitor who reloads the page, follows a link to a section, comes back, saves data or asks for less motion. |
| Scenes pinned to the window and played by the scroll | Scenes that play by themselves when they come into view | The visitor sets the pace, can stop at any moment and go back, and nothing runs longer than five seconds by itself. The cost is a longer page: a scene takes two windows of scroll. A window too low for a scene, reduced motion and no JavaScript get it unpinned. |
| Under a finger, scenes that play by themselves | The same pinned scenes on a phone | A phone scrolls without waiting for a script, and a finger throws the page: pinned scenes shook, and were passed before they had been seen. The page is also a third shorter there. The cost is that every scene is made for both. |
| A pace for the wheel | The browser's own scrolling | A flick would take the page past a whole scene, or past a line before it was written. The cost is a wheel that does less than on other sites, so only the wheel has it, never the keys, the scroll bar or a finger, and nobody who asks for less motion. |
| The scroll's films as one image of 112 pictures | A video whose time the scroll sets | Any picture is there at once in both directions, in every browser, and the shader can recolour it for the theme. The cost is 140 to 330 kB for each film, loaded only when its scene is near. |
| One page for each project, plain first, the depth folded into it | A short page for recruiters and a long one for engineers | Nobody has to know which of the two they are, and the two cannot drift apart. The cost is that an engineer opens two folds, and that every part is written twice. |
| Demo films on this origin, their ranges served by the Worker | An embedded YouTube or Vimeo player | A player from another host brings its scripts and cookies, and the CSP and the privacy note would have to allow them. The cost is one Worker request for each range, about 29 MB in the repository, and WebM alone: a browser that cannot play VP9 leaves its reader the steps under the film. |
| Demo films drawn by a script from a recording | A screen recording, or an editor | The words and the figures are text in one file, in both languages over one recording, so a correction is a new run and not a new cut. The cost is a script to maintain, and about 200 MB of recordings kept outside the repository. |
| A dock at the foot of the window, with names | A header with a menu | Every section is a tap away where a thumb reaches it, two on a phone while its bar is small, and the top of the page is free. An earlier version had a dock of icons alone, and a sticky header replaced it because labels say where they lead; this one has the labels where there is room, and on a phone the icon of the part being read is marked and each has its name for a screen reader. The cost is a strip of the window, which the page leaves free at its end and under a focused element. |
| All ways round the site in the dock | Buttons and links where each is needed | There is one place to look, and it is always there. A project's own name stays a link, for a reader without JavaScript and for a search engine. |
| Diagrams as data, drawn as SVG | Exported images | Themable, sharp at any size, real text for screen readers, and each a few lines to change. |
| Remove the globe, the contribution graph and the first reveal animation | Keeping them | Decorative, template-derived, and two of them were extra dependencies and a weekly bot commit. What moves now is made for this site, without a dependency. |
