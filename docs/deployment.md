# Deployment

The site and its contact API are one Cloudflare Worker with static assets,
configured in `frontend/wrangler.jsonc` and published by
`.github/workflows/deploy.yml`. There is no other host.

## How a change reaches the site

```mermaid
flowchart TD
  pr["Pull request"] --> checks["CI: lint, types, tests, invariants, build,<br/>size budgets, audit, browser suite in three engines, gitleaks"]
  checks -- "merged" --> main["Push to main"]
  main --> again["The same CI jobs"]
  again -- "all pass" --> build["deploy.yml: build behind the prebuild gate"]
  build --> publish["wrangler deploy<br/>Wrangler from deploy/package-lock.json"]
  publish --> verify["verify-deploy.mjs checks the live origin"]
  verify -- "all pass" --> live["The new version is live and confirmed"]
  live --> indexnow["indexnow.ts sends the changed pages to IndexNow"]
  verify -- "a check fails" --> failed["The version before is put back,<br/>and the run fails"]
  again -- "a job fails" --> stopped["Nothing is published"]
```

1. A pull request runs CI (`ci.yml`): lint, type check, unit and Worker
   tests, repository invariants, a build, size budgets, `npm audit` and the
   signatures of the packages in one job; the browser suite in one job each for
   Chromium and Firefox, and divided between three for WebKit, which is the
   slowest there; gitleaks over the full history in the last. Nothing is
   published from a pull request.
2. A push to `main` runs the same jobs, and once all of them pass, calls
   `deploy.yml`, which builds again behind the prebuild gate and runs
   `wrangler deploy` with the Wrangler pinned in `deploy/package-lock.json`.
   Cloudflare switches to the new version only when the upload has finished.
   A push to `main` during a run waits for it to end, so a deploy that has begun
   is always checked, and versions go live in the order they were merged.
3. `scripts/verify-deploy.mjs` then checks the live origin: it serves this
   build's entry script and every other script and stylesheet of the build,
   applies every rule in `_headers`, answers every page
   in the sitemap, follows every rule in `_redirects` with a 301 (each of those
   pages asked for without its trailing slash, and the address of a retired
   page), answers unknown paths with the 404 page and a 404, which no browser
   keeps even under `/assets/` or `/fonts/`,
   redirects HTTP and the bare domain to `https://www.`, and reports the Worker healthy with
   its mail and Turnstile secrets set and its own HSTS header. What fails is asked
   again for 90 seconds, because a new version takes some to reach every
   location. If it still fails, `wrangler rollback` puts the version before
   back, and the run fails.
4. `scripts/indexnow.ts` then sends IndexNow the pages that are new, whose
   `lastmod` moved, or that left the sitemap, compared with the sitemap the
   site served before the deploy ([Search and analytics](#search-and-analytics)).
   A refused submission fails the run too, after the site is already live.

Nothing but `ci.yml` starts `deploy.yml`, so no commit goes live unchecked. To
publish `main` again without a new commit, re-run the Deploy job of its last CI
run (GitHub allows it for 30 days), or start the CI workflow by hand on `main`,
which checks everything first.

Between deploys, `health.yml` runs once a day and fails, which emails the
owner, if the home page or the Worker does not answer, if the mail or Turnstile
secret is missing, if `security.txt` or the domain is about to expire, or if a
record the site depends on has gone or stopped validating
([Domain](#domain)). A weekly `links.yml` checks every link in the content and
the docs. GitHub switches both schedules off after 60 days without activity in
the repository; the Actions tab then has a button that starts them again.

## The rules on `main`

`main` takes changes only through a pull request. A ruleset in the
repository's settings, "Protect main", refuses a direct push, a force push
and deletion, and lets a pull request merge once five checks have passed:

- `Site and Worker (lint, types, tests, invariants, build, size, audit)`
- `Browser tests (Playwright + axe)`
- `Browser tests (firefox)`
- `Browser tests (webkit)`
- `Secret scan (gitleaks)`

No approval is required, because the repository has one maintainer, and
nobody is exempt, the owner included. `Deploy` is not on the list: it runs
only after a merge.

`Browser tests (webkit)` runs no test itself. It stands for the three jobs that
share WebKit's, and passes only when each of them has said that it passed: one
that fails, is cancelled or does not run stops the merge.

The ruleset knows each check by the name of its job in `ci.yml`. Rename a
job there and every pull request waits for a check that never reports, until
the ruleset names the new one (Settings, Rules, Rulesets). The invariants test
compares the jobs with the list above, so change that with them.

Other settings of the repository that the pipeline relies on, none of them in a
file:

| Setting | Effect |
|---|---|
| Actions must be pinned to a full commit SHA | A workflow that names an action by a tag does not run |
| Workflow permissions: read only | A job that asks for nothing can only read |
| Secret scanning with push protection | GitHub refuses a push that holds a key it knows |
| CodeQL, default setup | Reads the code and the workflows on each pull request and once a week. Not one of the five checks |
| Dependabot alerts and security updates | A pull request for a vulnerable package, without the week's wait of the others |
| Private vulnerability reporting | The form [SECURITY.md](../SECURITY.md) links to |
| Immutable releases | A published release and its tag stay as they are |

Dependabot also proposes new versions of the actions. The one tool it cannot see
is gitleaks, which `ci.yml` downloads by version and checks against the hash
beside it; both are moved by hand.

## One-time setup: the Worker's secrets

The contact API needs four values. They are Worker secrets, so they survive
deploys and never appear in the repository. From the repository root, with
Wrangler signed in to the account that owns the site:

```bash
npm ci --prefix deploy                                         # Wrangler, from its lockfile
npm --prefix deploy run wrangler -- secret put RESEND_API_KEY
npm --prefix deploy run wrangler -- secret put EMAIL_FROM     # Portfolio contact form <contact@syedwaleedahmed.me>
npm --prefix deploy run wrangler -- secret put EMAIL_TO       # the inbox that receives messages
npm --prefix deploy run wrangler -- secret put TURNSTILE_SECRET_KEY  # the Turnstile widget's secret key
```

The same can be done in the dashboard under the Worker's Settings, Variables
and Secrets. Until they are set, `/api/health` reports `"mailer": "missing"`
or `"turnstile": "missing"`, the form answers 503 and offers the email
address, and the deploy verification fails, which is the intended signal.

The Turnstile widget lives in the Cloudflare dashboard under Turnstile: named
"Portfolio contact form", in Managed mode, with `www.syedwaleedahmed.me` as
its only hostname and pre-clearance off. Its site key is public and sits in
`src/shared/contact.ts`; its secret key is the Worker secret above. Rotating
the secret there (Rotate secret key) means setting the Worker secret again,
or the form answers 503. Deleting the widget, or changing its hostname,
stops every send, and only the API's 403s would show it.

The sender's domain is verified in Resend (region Ireland). That rests on
four records in the Cloudflare zone, all DNS only: the DKIM key
`resend._domainkey` (TXT), `send` and `rsend` (CNAMEs to Resend's servers),
and `_dmarc` (TXT). Removing any of them stops delivery; `health.yml` checks
all four once a day, and Resend's Domains page shows the status. The domain
has no MX record, because nothing receives mail there.

The same records keep others from sending as the domain. `_dmarc` is
`p=reject`, and its `rua` address is Cloudflare's, so reports appear under
Email, DMARC Management. Resend's mail passes because its DKIM signature is
for the apex and its envelope sender is `send`, which aligns with it. The
apex itself has `v=spf1 -all`, because nothing sends from the bare domain. A
new sender would need its own DKIM key in the zone before its first message,
or receivers drop it.

The first deploy with the Worker also creates the `ContactLimiter` Durable
Object class (the `v1` migration in `wrangler.jsonc`). SQLite-backed Durable
Objects are available on the free Workers plan.

## Credentials in GitHub

| Name | Kind | Use |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Secret of the `production` environment | Scoped to Workers on one account; used only by `deploy.yml` |
| `CLOUDFLARE_ACCOUNT_ID` | Repository variable | An identifier, kept out of `wrangler.jsonc` so the file is safe to publish |

The `production` environment accepts deployments from `main` only, and the
token belongs to it rather than to the repository: a repository secret can be
read by a workflow on any branch, an environment secret only by a job that
declares the environment and passes its rule. The deploy job declares it and
reads the token from it. `ci.yml` calls `deploy.yml` with `secrets: inherit`,
because a called workflow sees no secret its caller does not hand on, and an
environment secret is no exception. To replace the token, roll
it in Cloudflare (My Profile, API Tokens) and set the new value under
Settings, Environments, `production`.

Within the deploy job, only the publish and the step that takes it back
receive the token.
Wrangler is installed before it, from `deploy/package-lock.json` and without
install scripts, so every package that step runs is pinned by hash. Dependabot
proposes Wrangler updates weekly, a week after each release.

## Domain

`syedwaleedahmed.me` is registered at Spaceship until 2027-12-22, with
auto-renew off, so it has to be renewed by hand before then; the registrar
only names Cloudflare's nameservers and holds the DS record. The zone is on
Cloudflare's free plan, in the same account as the Worker.

`health.yml` watches both once a day, reading only public answers:

- **The registration**, over RDAP from the registry's operator, Identity
  Digital (`.me` is missing from IANA's RDAP bootstrap list, so the address
  is in the workflow). The run fails from 60 days before the expiry date, and
  again every day until it is renewed, and also if the registry holds no DS
  record or names nameservers other than Cloudflare's.
- **The records**, through Google's DNS resolver, which validates DNSSEC: the
  apex SPF and `google-site-verification` TXT records, the CAA record for
  `pki.goog`, `_dmarc`, `resend._domainkey`, `send` and `rsend`. Each answer
  must carry the resolver's validated flag, so a broken signature chain
  fails the run as well as a missing record.

The run names the record and what breaks without it. A record added on
purpose needs no change there; one changed on purpose, such as a new DMARC
policy or another mail provider, needs its line in the workflow changed in
the same pull request.

The site's address is `https://www.syedwaleedahmed.me`. The routes in
`wrangler.jsonc` attach `www` and the bare domain to the Worker, and
Cloudflare creates their DNS records and certificates. Two zone settings act
before the Worker and are not in the repository; `verify-deploy.mjs` checks
both after every deploy:

| Setting | Where | Effect |
|---|---|---|
| Always Use HTTPS | SSL/TLS, Edge Certificates | `http://` answers 301 to `https://` |
| Redirect rule "Bare domain to www": hostname equals `syedwaleedahmed.me`, to `concat("https://www.syedwaleedahmed.me", http.request.uri.path)` with the query string kept, 301 | Rules, Redirect Rules | The bare domain answers 301 to the same path on `www`, from HTTP or HTTPS, in one step |

The rule sends every request for the bare domain away before the Worker
runs, so the form and the API are only ever used on `www`. Its target and
`SITE.url` must name the same host: if they disagree, a visitor follows the
rule to one host while the pages name the other as canonical.

Nine more are set there. `health.yml` checks two of them, DNSSEC and the CAA
record, once a day; nothing checks the rest:

| Setting | Where | Effect |
|---|---|---|
| Minimum TLS Version 1.2 | SSL/TLS, Edge Certificates | TLS 1.0 and 1.1 handshakes fail |
| Browser Cache TTL: Respect Existing Headers | Caching, Configuration | `_headers` alone decides how long a browser keeps a file |
| Email Address Obfuscation off | Security, Settings | Cloudflare never rewrites the address in a page, which would differ from what React renders and add a script |
| Network Error Logging off | Network | Browsers send no reports to Cloudflare, so a visit reaches no other host than the analytics beacon's and, near the form, Turnstile's |
| Certificate Transparency Monitoring | SSL/TLS, Edge Certificates | The account's email hears of every certificate a CA issues for the domain |
| DNSSEC | DNS, Settings | Cloudflare signs the zone; the DS record is at Spaceship |
| HSTS: 12 months, subdomains included, no preload | SSL/TLS, Edge Certificates | Every HTTPS answer carries the header, including the redirect from the bare domain and the rule's 429 below, which neither `_headers` nor the Worker writes |
| CAA record `0 issue "pki.goog"` at the apex | DNS, Records | Only the authorities Cloudflare issues from may issue a certificate for the domain |
| Rate limiting rule "Limit requests to the contact API" | Security, Security rules | An address that sends more than 20 requests in 10 seconds to a path under `/api/` is answered 429 for 10 seconds, before the Worker runs |

The zone's HSTS value is the one in `_headers`. Keep the two equal, so that
it does not matter which reaches the visitor: `verify-deploy.mjs` expects the
value in `_headers` on every page and on `/api/health`.

One CAA record is enough. While the zone holds any, Cloudflare answers a CAA
query with a record for each authority it issues from as well (`pki.goog`,
`letsencrypt.org`, `ssl.com`, `digicert.com` and `comodoca.com` on
2026-12-19), so its own certificates keep renewing. A host served from
somewhere else needs its provider's authority added as a record first, or
that provider cannot get a certificate for it.

The free plan allows one rate limiting rule, counted per address over 10
seconds. It is a ceiling on floods, not the form's limit, which the Worker
keeps itself ([architecture](architecture.md#the-contact-api)). Cloudflare's
count is not exact: of 45 requests sent together in one test, 44 were
answered before the block began. `verify-deploy.mjs` and `health.yml` each
read `/api/health` once and stay far below it.

Before moving the nameservers or the registration away from Cloudflare and
Spaceship, delete the DS record at Spaceship and wait a day. A DS that names a
key the new nameservers do not hold makes validating resolvers refuse the
domain.

The canonical origin is `SITE.url` in `frontend/src/content/site.ts`; the
first route and `SITE_URL` in `deploy.yml` must match it, which the
invariants test checks.

## Search and analytics

They live in accounts, not in the repository:

| Service | What is set up | Kept by |
|---|---|---|
| Google Search Console | One property, `https://www.syedwaleedahmed.me/`, with the sitemap submitted. The Domain property was removed on 2026-12-24, so old addresses without `www` no longer appear in the reports | A `google-site-verification` TXT record at the zone's apex, which verifies the property. Delete the record and the account can lose the site; `health.yml` checks it daily |
| Bing Webmaster Tools | The site `https://www.syedwaleedahmed.me/`, imported from Search Console with its sitemap; its pages were also submitted by URL on 2026-12-19 and 2026-12-21 | The import from Search Console, which verified it |
| IndexNow | No account. After each deploy `scripts/indexnow.ts` posts the changed pages to `api.indexnow.org`, which shares them with Bing, Yandex, Seznam, Naver and Yep | The key file `public/<key>.txt`, whose name and content are the key. Delete or rename it and every submission answers 403 |
| Cloudflare Web Analytics | The site `www.syedwaleedahmed.me`, installed as a JS snippet | The token in `head.ts`. Delete the site in the dashboard and the beacon still loads but nothing is counted |

The automatic setup, which injects the beacon at Cloudflare's edge, does not
reach pages served from the Worker's assets: a zone-level site counted no view
in a month and was removed on 2026-12-19. That is why the snippet is in the
markup. Views a local run of the built site sends appear under their own
host; the browser suite sends none.

The zone's own analytics (Analytics, under the zone) count every request by
path, country and status without any script, and Search Console and Bing
Webmaster Tools report the queries that lead to the site.

## Caching

HTML is served with `max-age=0, must-revalidate` (Cloudflare's default for
assets), so a deploy is visible on the next visit. Fingerprinted files in
`/assets/` and the font are immutable for a year. `/images/` keeps stable
names and revalidates. `/sw.js` is a kill switch that unregisters a service
worker an old version of the site installed; it stays, because removing it
would leave such a worker running.

A rule in `_headers` applies to its path whatever the status. A new version
takes seconds to reach every location, and with Cloudflare's own `404-page`
handling a browser that asked for a new script in between got a 404 it kept
for a year: the page could be read, but nothing on it that needs the script
worked, the form included. So `not_found_handling` in `wrangler.jsonc` is
`none`, which sends a path that matches no file, and only such a path, to the
Worker. `worker/notFound.ts` answers it with `404.html`, or `it/404.html`
below `/it/`, under that page's own
headers, `max-age=0, must-revalidate`. `verify-deploy.mjs` asks for a missing
file in each directory whose files are kept.

A browser can still be a few seconds early, or hold such a 404 from before.
If a page's own chunk does not load, `src/startOver.ts` asks for the page's
scripts past the cache and reloads the page, once. It cannot help when the
entry script or a chunk the entry imports is the one missing, since then
nothing of the page's runs; the next visit asks for it again.

A visit always gets the latest version, but a page can also be looked at
again without a visit: one left open in a tab, or brought back by the Back
button. `src/stayCurrent.ts` then compares its scripts and stylesheets with
the live page's and reloads if the site has changed, never while something is
typed in the form.

## Rolling back

A deploy that fails its verification goes back to the version before by itself.
The commit is still on `main` then, so the next deploy brings it again: fix or
revert it first. If what failed is a setting in Cloudflare and not the code, the
version before fails in the same way; correct the setting and re-run the failed
job.

For anything the verification does not see, revert the commit on `main`; the
revert deploys like any other change, after the checks. The Cloudflare dashboard
rolls the Worker back to an earlier version at once, without a commit (Workers,
`portfolio`, Deployments); the next deploy replaces it.

## Releases

A version marks a milestone; the site deploys continuously regardless.

1. In `CHANGELOG.md`, move the `Unreleased` entries under
   `## [X.Y.Z] - YYYY-MM-DD` and add the compare link at the end.
2. Set the version in `package.json` and `frontend/package.json` (the
   invariants test checks they match), and run
   `npm install --package-lock-only` in `frontend/`.
3. Merge the pull request, then tag the merge commit and publish the notes:

```bash
git tag -a vX.Y.Z -m "X.Y.Z" && git push origin vX.Y.Z
node scripts/release-notes.mjs X.Y.Z | gh release create vX.Y.Z --title "X.Y.Z" --notes-file - --verify-tag
```

`release-notes.mjs` joins each wrapped changelog paragraph onto one line,
because GitHub keeps line breaks in release notes. Releases are immutable once
published.
