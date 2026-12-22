# Design

## Direction

The site reads like an engineering report: numbered sections with their
titles in a column of their own, monospace metadata, figures with captions,
tables of results, and a contents list beside each case study. The aim is that
the design carries the same claim as the content, that the work is measured
and its limits are stated, rather than decoration around it.

It replaced a dark, cyan-gradient design whose interaction patterns (a
floating icon dock, a blur-fade reveal, a pointer light on cards, a dot field)
came from a popular portfolio template, and whose widgets (a WebGL globe, a
contribution graph) were decorative. They were removed rather than restyled.

Two personal touches stay: the hand-drawn crewmate favicon, and the greeting
`hi, Waleed here.` as the first line of the page, set in the monospace with a
blinking caret. The heading goes on as the social card does: the full name
and role at the greeting's size, then the claim at display size.

## Colour

Two themes, chosen by `prefers-color-scheme`, defined in
`src/styles/tokens.css`. Light is warm paper and ink with a rust accent; dark
is near-black with a soft orange accent. Components use roles, never values:

| Role | Light | Dark | Used for |
|---|---|---|---|
| `--color-bg` | `#f7f6f2` | `#111214` | The page |
| `--color-surface` | `#ffffff` | `#18191c` | Panels: the feature card, the form, tables |
| `--color-sunk` | `#efede6` | `#0c0d0e` | Wells: tags |
| `--color-ink-strong` to `--color-ink-muted` | four steps | four steps | Headings, body, secondary text, metadata |
| `--color-accent` | `#92290a` | `#ff9466` | Links, the primary button, focus, section numbers |
| `--color-rule`, `-strong`, `--color-field` | | | Hairlines, control outlines, form fields |
| `--color-success`, `-warning`, `-danger` | | | Form states only |

The invariants test computes, from this file, that every text colour, the
accent and the status colours hold 7:1 (WCAG AAA) on the page and on a panel
in both themes, that control outlines and field borders hold 3:1, and that no
other stylesheet writes a colour. The browser suite repeats the 7:1 check on
the rendered pages with axe's enhanced-contrast rule.

## Type

One self-hosted variable font, Hanken Grotesk (latin subset, 35 KB, preloaded,
with a metric-matched fallback so the swap moves nothing), and the system's
monospace for metadata, figures and code: labels, dates, names and steps. A
note that is a sentence is set in the text face. No text is smaller than 14px; the
browser suite checks it. Display sizes are fluid with `clamp()`, and above
1920px the root font scales with the viewport so a large monitor keeps the
proportions.

## Layout

- The container stops at 80rem. From 72rem each home section puts its
  number, title and summary in a sticky left column and the content beside
  it, so the page uses the width without stretching lines. Running text keeps
  a measure of `58ch`, which this face fills with about 70 characters on a
  typical line and 80 on the longest.
- What sits in a section's content column (project and role rows, the About
  and Contact splits, the skills and notes grids) lays itself out by that
  column's width with container queries, not by the screen's. The column is
  20rem narrower than the page when the section head is beside it, so one
  screen width can mean two very different amounts of room.
- Projects are rows rather than cards: name, period and links on the left;
  summary, pipeline strip and result on the right. The thesis project is a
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
- The header is sticky and opaque, with text links. Below 64rem, the
  narrowest bar that holds them on one line, the links fold into a
  `<details>` menu that works without JavaScript; a tap outside the open list
  closes it. A link to a section scrolls there and leaves the address as it
  was, so it never ends in `#contact`.
- Where the browser supports CSS scroll target groups (`:target-current`,
  Chromium 140 and later when this was written), the header marks the section
  being read and a case study's contents list marks the current heading, with
  no script. Other browsers show the lists unmarked.

## Components worth knowing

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
sections and case study headings take focus after a jump; the form announces
results in a live region, focuses the first invalid field and keeps what was
typed on failure; controls, and the links that stand alone in the header,
the footer and the link rows, are at least 44px tall, and on a touch screen
48px tall with icon-only buttons as wide; reduced motion
stops the caret and smooth scrolling; a table or diagram that scrolls sideways is a named
region the keyboard can reach. axe (WCAG 2.2 A and AA, and best practice) runs
on every page in both themes, and on each case study at phone width, in
Chromium, Firefox and WebKit in CI.

## Motion

Only colour and border transitions on hover and focus, and the caret. Nothing
moves on scroll, and a demo video plays only when the visitor presses play.

A transition is declared on the `:hover` state, not on the element at rest:
a colour eases in under the pointer and returns at once. Declared at rest it
also runs when the stylesheet arrives after the page, because Chromium treats
that as a change of style for anything inside a size container, and every
link there faded in from the browser's blue. The browser suite holds the
stylesheet back to check for it.

## Print

`src/styles/print.css` prints ink on white, hides the header, menu and form,
and spells out the address of each external link.

## Generated assets

- The social cards, 1200x630: `frontend/public/images/og-card.png`, the
  site's, with the portrait, greeting, name, role and claim; and one per case
  study in `frontend/public/images/og/`, named by its slug, with the label
  "Case study", the title and subtitle as the page sets them (the subtitle
  balanced over up to three lines), and the name, a small portrait and the
  address below a rule. All are drawn by `scripts/gen-og-card.mjs`, which reads
  the name and the projects from `src/content/` and the paths from `metaFor`:
  `npm i --no-save sharp fontkit wawoff2` from the repository root, then
  `node scripts/gen-og-card.mjs`, then delete the root `node_modules`. Run it
  after a change to a project's title or subtitle and after adding a project;
  the content tests fail while a case study has no card. Text is drawn as
  paths from the site's font, the colours copy the light theme's tokens, and
  the script stops on text that would run off a card or that the font subset
  cannot draw.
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
