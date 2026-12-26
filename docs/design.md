# Design

## Direction

One idea runs through the site: noise that settles into something readable,
as a diffusion model works. The opening film, the portrait, the background
and the headings all begin as noise and come to rest as what they are, and most
of them are drawn in characters, because the work shown here is code and
language. One thing leads through it: the caret of the greeting, which leaves
its line, writes how the work goes, lands as the first mark of the experience,
and has a line to say between the sections, until it is the visitor's turn.
Under that the site reads like an engineering report: section titles in a column of their own, monospace metadata, figures
with captions, tables of results, and a contents list beside each case study.

Motion has to say something about the work or the person, and it never holds a
fact: everything it shows is also in the text, which stands without it. Two
personal touches stay from earlier versions: the hand-drawn crewmate favicon,
and the greeting in lower case with a blinking caret as the page's first line.

The words are for a recruiter who may not be technical. Each project and each
job starts with one plain sentence, and the terms come after it.

## Colour

Two themes, defined in `src/styles/tokens.css`, each colour once for both
with `light-dark()`. The site has two colours, near those in which GitHub shows
Swift and C++, and its themes are each other turned round: dark is coral on wine
and near-black, light is raspberry on coral and near-white. Each has one accent
and two grounds, and the accent is never the hue of the ground it stands on, so
what can be pressed stands out.

A page opens in the theme of the visitor's system, or in the one they chose with
the small world in the dock: the other theme spreads from there over the window.
The choice is kept, and choosing what the system says anyway is no choice, so
the page goes back to following the system.

The two grounds are for the length of the page. Each section has the other one
than the section before it, both dark or both light, and there is no edge
between them: the window is one colour, and as a section comes up the next colour
spreads through the code behind the page, a character at a time, from the
pointer outwards (`components/layout/turn.ts`, `flow.ts`). It is tied to the
scroll and stands still with it. On a case study the page changes once, for the
way on to the next one.

Components use roles, never values:

| Role | Light | Dark | Used for |
|---|---|---|---|
| `--color-bg` | `#f7f3f3` | `#0e0a0c` | The page's first ground |
| `--color-bg-turned` | `#ffc6b0` | `#36081e` | Its second |
| `--color-surface` | `#fffdfc` | `#181215` | Panels: the feature card, the form, tables |
| `--color-sunk` | `#efe7e6` | `#080607` | Wells: tags |
| `--color-ink-strong` to `--color-ink-muted` | four steps from `#1b0b10` | four steps from `#f8edf1` | Headings, body, secondary text, metadata |
| `--color-accent` | `#7d0a38` | `#ff9f80` | Links, the primary button, focus, what is lit in the portrait |
| `--color-flow` | `#dd8f86` | `#96484c` | The code behind the page |
| `--film` | a filter | a filter | Gives the films, which are light on black, the theme's colour |
| `--glass`, `-lens`, `-shine`, `-edge` | | | The dock's panes |
| `--color-rule`, `-strong`, `--color-field` | | | Hairlines, control outlines, form fields |
| `--color-success`, `-warning`, `-danger` | | | Form states, and the opening film's wrong word |

The invariants test computes, from this file, that every text colour, the
accent and the status colours hold 7:1 (WCAG AAA) on both grounds and on a panel
in both themes, that the dock's words hold 7:1 on its glass whatever is under
it, that control outlines and field borders hold 3:1, and that no other
stylesheet writes a colour. The browser suite repeats the 7:1 check on
the rendered pages, on both grounds, with axe's enhanced-contrast rule.

## Type

One self-hosted variable font, Hanken Grotesk (latin subset, 35 KB, preloaded,
with a metric-matched fallback so the swap moves nothing), and the system's
monospace for metadata, figures and code: labels, dates, names and steps. A
note that is a sentence is set in the text face. No text is smaller than 14px; the
browser suite checks it. Display sizes are fluid with `clamp()`, and above
1920px the root font scales with the viewport so a large monitor keeps the
proportions.

## Layout

- The home page goes from the person to the evidence: the hero, which fills
  the window, three sentences on how the work goes, then Experience, Work,
  About and Contact. What a recruiter reads first is the
  present and the previous job, so those come before the projects. `SECTIONS`
  in `src/content/site.ts` holds the order for the page and the dock.
- The hero says who and what, and nothing else: the greeting, the claim and the
  portrait, which stands on the foot of the window. Beside it the copy is in
  the middle of the window's height. Availability, place, work
  authorisation and languages stand with the resume after the projects
  (`Brief.tsx`), all of it in short for a reader who has no time for all of it.
  Each of them is on the page once.
- The room between two sections is used: a line as large as those after the
  hero, or the brief. In Contact the form comes first, since the line before it
  says that it is the visitor's turn, and the other ways to me stand beside it, as large as posters and as
  tall as it is; under 48rem of column they stand below it, in a row or in a
  stack.
- The container stops at 80rem. From 72rem each home section puts its
  title and summary in a sticky left column and the content beside
  it, so the page uses the width without stretching lines. Running text keeps
  a measure of `58ch`, which this face fills with about 70 characters on a
  typical line and 80 on the longest.
- What sits in a section's content column (project and role rows, the About
  and Contact splits, the skills and notes grids) lays itself out by that
  column's width with container queries, not by the screen's. The column is
  20rem narrower than the page when the section head is beside it, so one
  screen width can mean two very different amounts of room.
- Projects are rows rather than cards: name, period and links on one side;
  the plain sentence, the scene, the summary, the pipeline strip and the
  result on the other. The thesis project is a
  panel above them. A project's name is a click target for its case study:
  the "Case study" link stretches over it, so there is still one link per
  project for a keyboard or a screen reader.
- Case studies put a sticky contents list beside the article from 64rem, and
  the same list in a `<details>` above the article below that. Text keeps the
  measure; diagrams and tables take the full column and scroll sideways
  rather than shrinking their text, with a shadow at the edge that has more
  to show. A diagram is never drawn narrower than 50rem, which keeps its
  smallest labels near 10px and still fits a 1280px laptop whole; a table's
  caption wraps to the frame and stays in it while the columns scroll.
- Each case study ends with links to the previous and the next one, side by
  side from 48rem. The studies form a ring, so a reader can go through all of
  them without returning to the home page.
- There is no bar at the top. The way round the site is the dock, two panes
  of glass at the foot of the window, where a thumb reaches them: one with the
  sections by name, one with what the visitor sets, the theme and the
  language. Every section is always one tap away, with no menu to open, and the page leaves the dock's height free
  at its end and under a focused element (`--dock`). A phone shows an icon over
  each name, a wide or a low window the names alone, and a window under
  22.5rem the icons alone, so a name never breaks over two lines in either
  language. A link to a section scrolls there and leaves the address as it
  was, so it never ends in `#contact`.
- Where the browser supports CSS scroll target groups (`:target-current`,
  Chromium 140 and later when this was written), a case study's contents list
  marks the current heading, with no script. Other browsers show it unmarked.

## Components worth knowing

- **Dock** (`components/layout/Dock.tsx`): a lens lies on the section being
  read (`lens.ts`). It goes over to the next name exactly as the page goes over
  to the next section and its ground, its front first, like a drop, and a line
  in it grows as the section is read. A finger or a pointer can also draw it
  along the bar: where it is let go, the page goes. The names stay plain links.
  The glass is
  frosted by CSS, and in Chromium `components/ui/glass.ts` adds an SVG
  displacement filter that bends the page at the rim of each pane, as thick
  glass does. Other browsers, and a visitor who asked for less transparency,
  get the frosted pane alone.
- **The world** (in the dock, `components/layout/turn.ts`): the theme switch, a
  small globe with its lower half in the dark, which turns over with the theme.
- **The caret's scene** (`components/home/Act.tsx`, `caret.ts`): three sentences
  as large as the window takes, pinned while the scroll writes them. Words act
  out what they say: the model's first guess is wrong and is taken back,
  "fails" tips over, each "again" waits longer than the last as a backoff does,
  "break it" comes apart, and there is a block for each of the 92 cases, the one
  that failed hollow. Every place of the page is one state of the scene, so
  scrolling back unwrites it. A screen reader has the sentences whole from the
  start, and so has everyone without the script or with reduced motion.
- **Lines** (`components/home/Line.tsx`, `caret.ts`): between two sections the
  caret writes one line as it comes up the window, first with a word it takes
  back. Then it waits behind the full stop. It never goes into the form, where a
  blinking caret would look as if typing had begun.
- **Asides** (`words.asides`, `.aside`): a comment in monospace under a section's
  title, a page's last word in the footer, one on the 404 page and one before the
  next case study. They are what a programmer would leave in the margin: dry,
  lower case, true, and never the only place where something is said. The slashes
  come from the style sheet, so a screen reader is spared them.
- **Brief** (`components/home/Brief.tsx`): the facts a recruiter screens on, and
  the resume in English and in Italian, two sheets of paper that slide out with
  the scroll, the one in the page's language first and on top. Each sheet is a
  link.
- **Ways** (`components/home/Contact.tsx`): email, LinkedIn and GitHub, each with
  a word to say. The accent fills one from the foot when it is pointed at.
- **The check for bots** (`components/home/useTurnstile.ts`): Cloudflare's widget
  shows itself only to a visitor it asks something of, and then as one more
  field above the button, as wide as the rest.
- **Portrait** (`components/home/Portrait.tsx`): the photo, set in the words
  of the projects. A diffusion model's forward formula takes it to noise and
  24 sampling steps bring it back as characters. Pointing at a part of the
  claim lights the words that are evidence for it; the pointer rubs the words
  away and shows the photo, and a caption says what the words are.
- **Scene** (`components/home/Plate.tsx`, `scenes.ts`): what each project does,
  acted out in a grid of 36 by 12 characters for a reader who has never written
  code. The last frame is in the page itself, and the scene repeats what the
  text beside it says, so a screen reader passes over it.
- **Pipeline strip** (`components/ui/Pipeline.tsx`): a project's core flow as
  an ordered list drawn as connected steps, in a row that wraps on a wide
  screen and down the page on a phone. It is a real list, so a screen reader
  hears the steps and their count.
- **Diagram** (`components/case-study/Diagram.tsx`): an architecture diagram
  from a small spec of boxes and edges, drawn as SVG with the theme's colours,
  with a title and a full text description. Each case study's diagrams are
  derived from that project's code and documentation.

## Accessibility

Landmarks and one `h1` per page; a skip link; one visible focus style;
sections and case study headings take focus after a jump; from one link to the
next with the keyboard the page moves at once, not smoothly; an error in the form
stands on the line of its field's name, so nothing below it moves; the form announces
results in a live region, focuses the first invalid field and keeps what was
typed on failure; controls, and the links that stand alone in the dock,
the footer and the link rows, are at least 44px tall, but for the compact
buttons at 36px, and on a touch screen all of them are 48px tall, with
icon-only buttons as wide; with reduced motion nothing moves, as
[Motion](#motion) says; everything that is only a picture is hidden from a
screen reader; a table or diagram that scrolls sideways is a named region the
keyboard can reach. axe (WCAG 2.2 A and AA, and best practice) runs
on every page in both themes, and on each case study at phone width, in
Chromium, Firefox and WebKit in CI.

## Motion

Written with the platform alone: WebGL2, the Web Animations API, CSS and two
short silent films. The rules that hold for all of it:

- **Five seconds.** Nothing that starts by itself moves longer than that, so
  none of it needs a pause button (WCAG 2.2.2). After it, only the visitor's
  pointer, press or scroll sets something off, and it comes to rest again. What
  is long is tied to the scroll instead of a clock. The
  caret is the one exception, and small.
- **Reduced motion** (`prefers-reduced-motion`): no opening film, and every
  other picture stands finished from the start; the grounds and the themes
  change at once. Reduced data
  (`navigator.connection.saveData`): no films.
- **Optional.** Each drawing is fetched after the page is up, in a chunk of its
  own. Without JavaScript, or without a graphics card (`inSoftware` in
  `components/ui/gl.ts`), the page shows the photo, the plain ground and the
  words.
- **The code that draws is what is drawn.** The background and the opening line
  are set in the source of their own shaders.

| Piece | Where | What it does |
|---|---|---|
| Opening film | `components/home/Opening.tsx`, `title.ts`, `public/opening.js` | "Hello, world." closes out of a storm of characters; its last word turns red, opens into code and closes as "production."; a comment is typed under it; and it all flies to the portrait. It plays on the first visit and on every reload, and the page neither scrolls nor shows until it is over. Escape ends it, and it ends itself on a computer too slow for it. It does not play on the way back from a case study, on a link to a section, or when the page replaces itself after a release |
| Portrait | `components/home/tokenPortrait.ts` | Continues from the film: the characters land as the noise the portrait is drawn from |
| The caret's scene and lines | `components/home/Act.tsx`, `Line.tsx`, `caret.ts` | The greeting's caret writes three sentences as the page is scrolled, sets the test cases, and lands on the timeline; then a line between each two sections, and waits at its end |
| Background | `components/layout/Backdrop.tsx`, `flow.ts` | A program types itself out behind the page, dim, and keeps clear of whatever is written over it. On the first screen the noise of the whole window draws together into the portrait, and after that the lines beside it are read into it, word by word, when the visitor moves. Between two sections it carries the change of ground |
| Theme | `components/layout/turn.ts` | A View Transition: the other theme grows from the switch in blocks. A browser without it changes at once |
| Pages | `styles/base.css` | A View Transition between two pages: the old one fades and the new one comes up. A browser without it changes at once |
| Scenes | `components/home/Plate.tsx`, `scenes.ts` | Each plays once when it comes into view, and again when pointed at |
| Headings | `components/ui/Decoded.tsx` | Settle from noise once, when they come into view |

A demo video plays only when the visitor presses play.

A CSS transition is declared on the `:hover` state, not on the element at rest:
a colour eases in under the pointer and returns at once. Declared at rest it
also runs when the stylesheet arrives after the page, because Chromium treats
that as a change of style for anything inside a size container, and every
link there faded in from the browser's blue. The browser suite holds the
stylesheet back to check for it.

## Print

`src/styles/print.css` prints ink on white in either theme, with the caret's
sentences and the resume's link whole, hides the dock, the background, the opening film and the form,
and spells out the address of each external link.

## Generated assets

- The social cards, 1200x630: `frontend/public/images/og-card.png`, the
  site's, with the cut-out portrait, greeting, name, role and claim; and one per case
  study in `frontend/public/images/og/`, named by its slug, with the label
  "Case study", the title and subtitle as the page sets them (the subtitle
  balanced over up to three lines), and the name, a small portrait and the
  address below a rule. All are drawn by `scripts/gen-og-card.mjs`, which reads
  the name and the projects from `src/content/` and the paths from `metaFor`:
  `npm i --no-save sharp fontkit wawoff2` from the repository root, then
  `node scripts/gen-og-card.mjs`, then delete the root `node_modules`. Run it
  after a change to a project's title or subtitle and after adding a project;
  the content tests fail while a case study has no card. Text is drawn as
  paths from the site's font, the colours copy the dark theme's tokens, and
  the script stops on text that would run off a card or that the font subset
  cannot draw.
- The portrait in `frontend/public/images/`: `portrait-360`, `-560` and `-840`,
  each `.avif` and `.webp`, with the background cut away, for the hero; and
  `Profile.webp`, the photo as taken, for the structured data and the case
  studies' cards.
- The home page's films in `src/assets/hero/`: `opening-wide.webm` (16:9) and
  `opening-tall.webm` (9:16), of which a visitor gets the one that fits the
  window, once it is certain that the film plays, and no one else gets either.
  Light on black, because
  the stylesheet blends them with the page, gives them the theme's colour and
  inverts them in the light theme (`--film`). VP9 in two passes at a constant quality of 37, silent, about 5 seconds
  and 370 to 430 kB each, with the index before the frames as for the demos;
  `.size-limit.js` holds their budgets.
- Case study screenshots in `src/assets/projects/` are taken from each
  project's live demo at two or three device pixels to one, framed 2:1 and
  saved 480, 960, 1440 and 1920px wide as AVIF and WebP. Two differ:
  RemindrAI's is drawn from the author's thesis poster at four, and the AI
  Workflow Assistant's is taken from a local run, because its live demo needs
  an account. A figure is up to 968px wide, so the widest file serves a
  screen with two device pixels to one; a narrower master would be stretched
  there.
- Demo videos in `src/assets/demos/`, one `<slug>.webm` with its poster,
  `<slug>.webp`: VP9, 1920x1080, silent, under 45 seconds and about 4 MB at
  most, with a keyframe every five seconds. The file's index comes before its
  frames (FFmpeg's `-cues_to_front 1`): at the end, where a WebM has it by
  default, WebKit failed when a visitor jumped ahead at once. Each shows a real run, recorded in a scripted browser, with captions
  drawn into the picture that state only what is on screen; a part that is
  sped up says so there, and joined takes in the caption. A silent video
  needs a text equivalent, so its figure's caption says in words what happens
  and with which result. A new recording of a demo can end in other figures:
  change the caption with it.
