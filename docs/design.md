# Design

## Direction

Three ideas run through the site.

- **What moves is made of characters**, because the work shown here is code
  and language. The cup in the opening film is typed and filled with the word
  "espresso", the portrait piles up from letters that come down like rain, and the
  films between the sections are drawn in the words they are about.
- **A thing of the trade is shown as a thing everyone knows.** A language model
  is a sentence with three gaps, a small model an elephant that has to fit a
  box, a check of figures a receipt. A reader who has never programmed can
  follow every page, and a programmer finds nothing in it that is wrong.
- **One caret leads through it.** It opens the page, blinks behind the last thing
  the reader came to, comes down on the next, writes the lines between the
  sections, and at the foot of the home page tries to fall once more and is thrown
  back.

Under that the site reads like an engineering report: section titles in a
column of their own, monospace metadata, figures with captions, tables of
results, and every result with its caveat.

The words are dry: one good line where there was room for three. Each project
and each job starts with one plain sentence, and the terms come after it.
Neither a joke nor a movement is ever the only place where a fact is stated:
the text stands without both. Two personal touches stay from earlier versions,
the hand-drawn crewmate favicon and the greeting in lower case as the page's
first line.

## Colour

Two themes, defined in `src/styles/tokens.css`, each colour written once for
both with `light-dark()`. The site has two colours, near those in which GitHub
shows Swift and C++, and its themes are each other turned round: dark is coral
on wine and near-black, light is raspberry on coral and near-white. Each has one
accent and two grounds, and the accent is never the hue of the ground it stands
on, so what can be pressed stands out.

A page opens in the theme of the visitor's system, or in the one they chose with
the small world in the dock: the other theme spreads from there over the window.
The choice is kept, and choosing what the system says anyway is no choice, so
the page goes back to following the system.

The two grounds are for the length of the page. As it is scrolled it goes from
the one to the other and back, both dark or both light, at every section and at
most of the scenes between them (`data-turn`). There is no edge: the window is
one colour, and as the next part comes up its colour spreads through the code
behind the page, a character at a time, from the pointer outwards
(`components/layout/turn.ts`, `flow.ts`). It is tied to the scroll and stands
still with it.

Components use roles, never values:

| Role | Light | Dark | Used for |
|---|---|---|---|
| `--color-bg` | `#f7f3f3` | `#0e0a0c` | The page's first ground |
| `--color-bg-turned` | `#ffc6b0` | `#36081e` | Its second |
| `--color-surface` | `#fffdfc` | `#181215` | Panels: the form, diagrams, what a case study folds away |
| `--color-sunk` | `#efe7e6` | `#080607` | Wells: tags |
| `--color-ink-strong` to `--color-ink-muted` | four steps from `#1b0b10` | four steps from `#f8edf1` | Headings, body, secondary text, metadata |
| `--color-accent` | `#7d0a38` | `#ff9f80` | Links, the primary button, focus, the caret, the scroll bar, what is lit in the portrait |
| `--color-flow` | `#dd8f86` | `#96484c` | The code behind the page |
| `--color-vivid` | `#c8104e` | `#ff6f4d` | The one coloured thing in a scene or a film, never text |
| `--color-paper`, `-print`, `-mark`, `-red-pen` | | | Paper in a scene, what is printed on it, a marker and a red pen; nearly the same by day and by night |
| `--color-far`, `-near`, `-on-near` | | | What stands behind in a scene, and what is written on it |
| `--glass`, `-lens`, `-shine`, `-edge` | | | The dock's panes |
| `--color-rule`, `-strong`, `--color-field` | | | Hairlines, control outlines, form fields |
| `--color-success`, `-warning`, `-danger` | | | Form states |

The invariants test computes, from this file, that every text colour, the
accent and the status colours hold 7:1 (WCAG AAA) on both grounds, on a panel
and in a well in both themes, that the dock's words hold 7:1 on its glass
whatever is under it, that control outlines and field borders hold 3:1, and that
no other stylesheet writes a colour. The browser suite repeats the 7:1 check on
the rendered pages, on both grounds, with axe's enhanced-contrast rule. The
colours of the scenes are not in the invariants test: `--color-vivid` is chosen
to hold 3:1 on both grounds, and what is written on paper 7:1.

## Type

One self-hosted variable font, Hanken Grotesk (latin subset, 35 KB, preloaded,
with a metric-matched fallback so the swap moves nothing), and the system's
monospace for metadata, figures and code: labels, dates, names and steps. A
note that is a sentence is set in the text face. No text is smaller than 14px; the
browser suite checks it. Display sizes are fluid with `clamp()`, and above
1920px the root font scales with the viewport so a large monitor keeps the
proportions.

## Layout

- **The home page** goes from the person to the evidence: the hero, which fills
  the window, then Experience, Work, About and Contact. What a recruiter reads
  first is the present and the previous job, so those come before the projects.
  `SECTIONS` in `src/content/site.ts` holds the order for the page and the dock.
- **The hero** says who and what, and nothing else: the greeting, the claim and
  the portrait, which stands on the foot of the window. Beside it the copy is in
  the middle of the window's height. Availability, place, work authorisation and
  languages stand with the resume after the projects (`Brief.tsx`), all of it in
  short for a reader who has no time for all of it. Each of them is on the page
  once.
- **Between two sections** there is one scene of the trade, and never two. What
  belongs to a job is under that job, and what belongs to a project is on its
  case study. The line before the form says that it is the visitor's turn.
- **The container** stops at 80rem. From 72rem each section, on the home page and
  on a case study, puts its title and summary in a sticky left column and the
  content beside it, so the page uses the width without stretching lines.
  Running text keeps a measure of `58ch`, which this face fills with about 70
  characters on a typical line and 80 on the longest.
- **What sits in a section's content column** lays itself out by that column's
  width with container queries, not by the screen's. The column is 20rem
  narrower than the page when the section head is beside it, so one screen width
  can mean two very different amounts of room.
- **Projects** are rows rather than cards, and every project has the same one:
  name, the plain sentence, the links and the measured result on one side, its
  scene in characters on the other. The technical summary and the pipeline are on
  the case study. A project's name is a click target for its case study: the
  "Case study" button stretches over it, so there is still one link per project
  for a keyboard or a screen reader.
- **In Contact** the form comes first, and the other ways to me stand beside it,
  as large as posters and as tall as it is; under 48rem of column they stand
  below it, in a row or in a stack.
- **There is no bar at the top.** The way round the site is the dock, at the foot
  of the window, where a thumb reaches it. The parts of a page are one tap away
  with no menu to open, and the page leaves the dock's height free at its end and
  under a focused element (`--dock`). A wide window shows the names at the top of
  the page and icons while the page is read, until a pointer rests on one or the
  keyboard comes; a phone, held either way, shows icons, and the name of the one
  that is touched over the finger. A name never breaks over two lines in either
  language. A link to a section
  leaves the address as it was, so it never ends in `#contact`. To glide past
  twenty windows would be a blur and a wait, so the page is brought near its target
  at once and glides only the last of the way.

### The case studies

Every project's page has the same parts in the same order
(`components/case-study/CaseStudy.tsx`):

| Part | What is in it |
|---|---|
| Header | What it is, one plain sentence, my role, the stack, the links |
| A film | The project as a thing everyone has seen, played by the scroll |
| In short | Four answers: the problem, what it does, what came of it, the catch |
| How to use it, `#demo` | A film of the project in use, its caption, and its steps in words |
| How it works, `#how` | Plain, then folded: the summary, the pipeline, the diagrams, the decisions |
| A scene | One thing the project does, played by the scroll once it has been explained |
| Does it work?, `#results` | Plain, then folded: the tables, the intervals, the method |
| What it cannot do, `#limits` | The limits, and where the rest is: on GitHub, or with me for the private one |

Where the problem itself needs showing, a scene of it stands before "How to use
it".

- **Plain first, depth folded.** Each part can be read by somebody who has never
  written a line of code. What is for whoever builds such things is in a
  `<details>` of the part it belongs to ("Under the hood"), and the page is
  complete without opening one: a figure outside a fold has its caveat outside it
  too.
- **`#demo` is an address other pages use.** The projects' READMEs link to it, so
  the id stays as it is.
- **On these pages the dock holds the project's parts**: All work, Demo, How it
  works, Results, and Next. The studies form a ring, so a reader can go through all
  of them from the dock. Which project is next is said to a screen reader and in
  the link's title: in the bar it would be longer than the other names together.
  Under 22.5rem the icon for How it works is left out, because five do not fit.
- Text keeps the measure; diagrams and tables take the full column and scroll
  sideways rather than shrinking their text, with a shadow at the edge that has
  more to show. A diagram is never drawn narrower than 50rem, which keeps its
  smallest labels near 10px; a table's caption wraps to the frame and stays in it
  while the columns scroll.

## Components worth knowing

- **Dock** (`components/layout/Dock.tsx`): three panes of glass, one with the
  parts of the page by name, one with what the visitor sets, the theme and the
  language, and one that leads back to the top, there once the reader has left
  it. A lens lies on the part being read (`lens.ts`). It goes over to the next
  name exactly as the page goes over to the next section and its ground, its
  front first, like a drop, and a line in it grows as the section is read. To what
  is pressed it goes at once and waits there for the page, and a finger or a
  pointer can also draw it along the bar: where it is let go, the page goes. What
  is under the pointer comes up a little, a long name no more than a short one, and
  a light in the glass goes with it (`near.ts`). While the page is read the names
  fold away and leave their icons (`fold.ts`). They come back when a pointer rests
  on one, and that one stays under it while the bar grows round it. A pointer on its
  way to the theme or the language sees nothing move. The names stay plain links. The glass is frosted by CSS, and in Chromium
  `components/ui/glass.ts` adds an SVG displacement filter that bends the page at
  the rim of each pane, as thick glass does. Other browsers get the frosted pane
  alone, and a visitor who asked for less transparency a solid one.
- **The world** (in the dock, `components/layout/turn.ts`): the theme switch, a
  small globe with its lower half in the dark, which turns over with the theme.
- **Stage** (`components/home/Stage.tsx`, `Stage.css`, `follow.ts`): a scene that
  is pinned to the window while the scroll plays it. `follow.ts` writes one number
  on it, `--go`, from 0 to 1, and the scene's stylesheet works everything out from
  that, so every place of the page is one state of the scene and scrolling back
  takes it back. A scene too high for the window gives up its air first
  (`data-tight`); if that is not enough it is not pinned and plays as it goes by
  (`data-loose`), because the end of it would never be seen. No scene is pinned in
  a window lower than 42rem, or 34rem from a width of 64rem.
- **The scenes** are drawn with HTML, SVG and CSS alone. On the home page:
  `Guess` (how a language model writes), `Interview`, `Same` and `Drawers` (one
  under each job) and `Captcha` (does the pole count). On the case studies: `Week`
  and `Layers` for RemindrAI, and in `components/case-study/` `Homework`,
  `Longer`, `Rounded`, `Checked` and `Traced`, one for each of the others. What is
  made up in a scene is said to be, under it.
- **Scene films** (`components/home/Shown.tsx`, `components/ui/Film.tsx`,
  `play.ts`, `reel.ts`): a plaster figure acts out the steps beside it, one film
  for each project and three between the sections of the home page: dominoes, a
  duck, the tower of Pisa. The film is drawn in the letters of those steps, and
  one thing in it is in `--color-vivid`. Each step takes the same scroll, however
  long it is on film.
- **Caret** (`components/ui/Caret.tsx`, `travel.ts`): every stop has a caret of
  its own, and only the one the reader is at is seen. On its way between two it is
  a thing with a weight: it leaves crumbs, and what it lands on gives a little. It
  never goes into the form, where a blinking caret would look as if typing had
  begun.
- **Lines** (`components/home/Line.tsx`, `caret.ts`): a line as large as the
  window takes, over a scene, over the brief or on its own. The caret writes it as
  it comes up the window, first with a word it takes back.
- **Cup** (`components/home/Cup.tsx`): coffee beside About, as full as what is
  left to read, with a word to say at each level.
- **Goodbye** (`components/home/Goodbye.tsx`, `land.ts`): the end of the home page.
  Its letters fall onto its last line, and the caret steps off that line into a
  net.
- **Code wall** (`components/ui/CodeWall.tsx`, `discover.ts`, `wall.ts`): the top of
  the 404 page. The camera draws back from a wall of code until two lines can be
  read in it.
- **Footer** (`components/layout/SiteFooter.tsx`): one line, signed as code is: a
  comment and `git blame waleed`, which leads to the source. Every page but the
  home page, which has the contact section, also has `sudo hire waleed`, which
  writes an email.
- **Asides** (`words.asides`, `.aside`): a comment in monospace under a title, in
  the footer and on the 404 page, what a programmer would leave in the margin:
  dry, lower case, true, and never the only place where something is said. The
  slashes come from the stylesheet, so a screen reader is spared them.
- **Brief** (`components/home/Brief.tsx`): the facts a recruiter screens on, and
  the resume in English and in Italian, two sheets of paper that slide out with
  the scroll, the one in the page's language first and on top. Each sheet is a
  link.
- **Ways** (`components/home/Contact.tsx`): email, LinkedIn and GitHub, each with
  a word to say. The accent fills one from the foot when it is pointed at.
- **The form** (`components/home/ContactForm.tsx`): an error stands on the line of
  its field's name, so nothing below it moves. Cloudflare's widget
  (`useTurnstile.ts`) shows itself only to a visitor it asks something of, and then
  as one more field above the button, as wide as the rest. The letters of a message
  that has been sent leave the box and fly into the envelope beside it
  (`depart.ts`).
- **Portrait** (`components/home/Portrait.tsx`): the photo, set in the words
  of the projects. The letters come down from above, each to its own place, and pile
  up from the shoulders to the hair in under two seconds. Pointing at a part of the
  claim lights the words that are evidence for it; the pointer rubs the words
  away and shows the photo, and a caption says what the words are.
- **A project's scene** (`components/home/Plate.tsx`, `scenes.ts`): what the
  project does, acted out in a grid of 36 by 12 characters for a reader who has
  never written code. The last frame is in the page itself, and the scene repeats
  what the text beside it says, so a screen reader passes over it.
- **Pipeline strip** (`components/ui/Pipeline.tsx`): a project's core flow as
  an ordered list drawn as connected steps, in a row that wraps on a wide
  screen and down the page on a phone. It is a real list, so a screen reader
  hears the steps and their count.
- **Diagram** (`components/case-study/Diagram.tsx`): an architecture diagram
  from a small spec of boxes and edges, drawn as SVG with the theme's colours,
  with a title and a full text description. Each case study's diagrams are
  derived from that project's code and documentation.
- **The scroll bar and the pointer** are in the theme too. The bar is a pile of
  carets on a dotted line (`styles/base.css`); where only its colours can be set,
  it has those. The pointer is an arrow, a hand and the I of a text, drawn dot by
  dot (`components/layout/pointer.ts`). Both are the browser's own in another
  picture, so they are as fast as ever, and a touch screen gets neither.

## Accessibility

Landmarks and one `h1` per page; a skip link; one visible focus style;
sections take focus after a jump; from one link to the next with the keyboard the
page moves at once, not smoothly; the form announces results in a live region,
focuses the first invalid field and keeps what was typed on failure; controls, and
the links that stand alone in the dock, the footer and the link rows, are at least
44px tall, but for the compact buttons at 36px and, in a window under 18.5rem, the
dock's at 40px wide, and on a touch screen 48px; with reduced motion nothing moves,
as [Motion](#motion) says; everything that is only a picture is hidden from a
screen reader, which has the lines the caret writes whole and from the start; what
is folded is a native `<details>`; a table or diagram that scrolls sideways is a
named region the keyboard can reach. axe (WCAG 2.2 A and AA, and best practice)
runs on every page in both themes, and on each case study at phone width, in
Chromium, Firefox and WebKit in CI.

## Motion

Written with the platform alone: WebGL2, the Web Animations API and CSS. The
rules that hold for all of it:

- **The scroll is the clock.** What is long, a scene, a film or a line, is tied to
  the scroll: it stands still when the visitor does and goes back when they do. Only
  a line may finish a moment later, because it is written at the speed of a hand on
  the keys.
- **Five seconds.** Nothing that starts by itself moves longer than that, so
  none of it needs a pause button (WCAG 2.2.2). After it, only the visitor's
  pointer, press or scroll sets something off, and it comes to rest again. The
  exception is the caret's blinking, which is small.
- **Reduced motion** (`prefers-reduced-motion`): no opening film, no pinned scene
  and no pace on the wheel; every picture stands finished from the start; the
  grounds, the themes and the pages change at once. Reduced data
  (`navigator.connection.saveData`): no opening film.
- **Optional.** What moves is fetched after the page is up, in chunks of its own.
  Without JavaScript, or without WebGL2, the page shows the photo, the plain
  ground, the last picture of each film and the words. A computer that draws
  without a graphics card (`inSoftware` in `components/ui/gl.ts`) is spared the
  background, the wall of the 404 page and the fall of the portrait's letters.
- **The code that draws is what is drawn.** The background and the wall of the 404
  page are set in the source of their own shaders.

| Piece | Where | What it does |
|---|---|---|
| Opening film | `components/home/Opening.tsx`, `brew.ts`, `Opening.css`, `public/opening.js` | The caret comes down on an empty window and writes "It works on my machine. The coffee machine." while the cup above it is filled. It wipes both away, grows as high as the window and opens into the page, all in less than five seconds. It plays on the first visit and on every reload, and the page does not scroll until it is over. Escape ends it, and it ends itself on a computer too slow for it. It does not play on the way back from a case study, on a link to a section, or when the page replaces itself after a release |
| Portrait | `components/home/tokenPortrait.ts` | Its letters fall into place as the film opens (`handover.ts`), then it lights each part of the claim in turn |
| Caret and lines | `components/ui/travel.ts`, `components/home/caret.ts` | One caret comes down on each stop from above, on the way down the page and on the way back up, in 0.14 to 0.4 seconds and always onto the stop itself, so a page that goes by fast never leaves it behind. A line it begins once it is there, at no more than 50 keystrokes a second |
| Scenes | `components/home/Stage.tsx`, `follow.ts` | Pinned while they play, and played by the scroll |
| Scene films | `components/ui/play.ts`, `reel.ts` | 112 pictures in one image, of which the scroll asks for any at once, forwards and backwards |
| Projects' scenes | `components/home/Plate.tsx`, `scenes.ts` | What each begins with comes down from above. It plays once when it comes into view, and again when pointed at |
| Background | `components/layout/Backdrop.tsx`, `flow.ts` | A program types itself out behind the page, dim, and keeps clear of whatever is written over it. On the first screen the lines beside the portrait are read into it, word by word, when the visitor moves. Between two parts of the page it carries the change of ground |
| The wheel | `components/layout/pace.ts` | The wheel says how far, and the page goes there at 1.5 windows a second at most, at 0.62 while a scene is pinned and at 0.3 while the caret writes a line, and never more than about half a window past the hand. The keys, the scroll bar, a finger and the dock's links move the page as they always do |
| Theme | `components/layout/turn.ts` | A View Transition: the other theme grows from the switch in blocks. A browser without it changes at once |
| Pages | `styles/base.css`, `public/before.js` | A View Transition between two pages. To a project, and from one to the next, the new page is drawn over the old one from the right, with a caret as its edge; on the way back it is drawn away again. Between any other two the old one fades and the new one comes up. The dock stays where it is. A browser without it changes at once |
| Headings | `components/ui/Decoded.tsx` | Settle from noise once, when they come into view |
| Sent message | `components/home/depart.ts` | Its letters leave the box in an arc |
| End of the page | `components/home/land.ts` | The letters fall, a letter that is pointed at jumps, and the caret tries the net |

A demo film plays only when the visitor presses play.

A CSS transition is declared on the `:hover` state, not on the element at rest:
a colour eases in under the pointer and returns at once. Declared at rest it
also runs when the stylesheet arrives after the page, because Chromium treats
that as a change of style for anything inside a size container, and every
link there faded in from the browser's blue. The browser suite holds the
stylesheet back to check for it.

## Print

`src/styles/print.css` prints ink on white in either theme. A scene is printed
with its words and without its picture, the caret's lines and the resume's links
are whole, what a case study folds away lies open, and the address of each external
link is spelled out. The dock, the background, the opening film, the demo films, the
end of the home page and the form are left out.

## Generated assets

### Social cards

1200x630: `frontend/public/images/og-card.png`, the site's, with the cut-out
portrait, greeting, name, role and claim; and one per case study in
`frontend/public/images/og/`, named by its slug, with the label "Case study", the
title and subtitle as the page sets them (the subtitle balanced over up to three
lines), and the name, a small portrait and the address below a rule. All are drawn
by `scripts/gen-og-card.mjs`, which reads the name and the projects from
`src/content/` and the paths from `metaFor`: `npm i --no-save sharp fontkit
wawoff2` from the repository root, then `node scripts/gen-og-card.mjs`, then
delete the root `node_modules`. Run it after a change to a project's title or
subtitle and after adding a project; the content tests fail while a case study has
no card. Text is drawn as paths from the site's font, the colours copy the dark
theme's tokens, and the script stops on text that would run off a card or that the
font subset cannot draw.

### Portrait

In `frontend/public/images/`: `portrait-360`, `-560` and `-840`, each `.avif` and
`.webp`, with the background cut away, for the hero; and `Profile.webp`, the photo
as taken, for the structured data and the case studies' cards.

### Scene films

In `frontend/src/assets/films/`, two files for each: `<name>.webp`, the film, and
`<name>-still.webp`, its last picture, which is what the page itself holds. A film
is one image of 112 pictures, 16 to a row. The upper half says how light each point
is, and the lower half what is there at all, shadows included, and which of it is
the coloured thing, so the shader can set it on either ground in either theme. A
picture is 192x144, or 236x118 in a wide film. A film is 140 to 330 kB and loads
once its scene is less than a window away. `CUTS` in `components/home/Shown.tsx`
says at which picture each step begins, set by eye.

### Demo films

In `frontend/src/assets/demos/`: for each project `<slug>.webm` in English and
`<slug>.it.webm` in Italian, each with its poster (`.webp`). VP9, 1920x1080 at 30
frames a second, silent, 27 to 31 seconds and 1.9 to 2.8 MB each.

All of them have one plan. A plaster figure opens the film while the project's name
is written beside it: white plaster, one coral-red thing, black ground. Then the
project is used, with a numbered step under the picture. Then come three figures,
with their caveats, and the stack. Five show a recording of the real project, made
on 2026-12-26: four of the hosted demos, and the AI Workflow Assistant from a local
copy, because its demo needs an account. A part that runs at 1.3 times its speed or
more says so in the picture. RemindrAI is private, so its film is drawn from the
published design, and says that it is a drawing.

A silent film needs a text equivalent: the steps under it say what happens, and the
figure's caption what it shows and what it does not.

`frontend/scripts/gen-demos.mjs` makes them. It opens a page in a browser, which
draws the film on a canvas frame by frame and encodes it with WebCodecs, so no FFmpeg
or other tool is needed, only Microsoft Edge or another Chromium with VP9
(`PLAYWRIGHT_CHANNEL`).

| In `frontend/scripts/demos/` | What it is for |
|---|---|
| `record.mjs` | Records one of the five as it is used: every picture the browser draws, and the way of the pointer |
| `films.js` | What each film shows: which moments of the recording, how fast, which part of the page, and the words in both languages |
| `draw.js` | Draws any moment of a film on the canvas |
| `reminders.js` | Draws RemindrAI's part of its film, in place of a recording |
| `page.js` | The browser's side: goes through the film, encodes it and hands back the file and the poster |
| `webm.js` | Writes the file, with its index before the frames |

The recordings and the opening clips are about 200 MB, too large for the repository.
They are in `demo-takes/` at its root, which git ignores, on the author's computer
only; `DEMO_TAKES` names another folder. A recording is a folder of pictures with a
`log.json`, and an opening is `open/<slug>.mp4`. From `frontend/`:

```bash
node scripts/demos/record.mjs llm-as-judge           # record it again: this asks the live model
node scripts/gen-demos.mjs --stills llm-as-judge en  # 16 moments on one sheet, in demo-takes/
node scripts/gen-demos.mjs llm-as-judge              # the film and its poster, in both languages
```

Without a slug `gen-demos.mjs` makes all of them. A change to the words needs no new
recording. A live model can answer a new one with other figures: look at the stills,
set the moments and the words in `films.js` again, and change the steps and the
caption in the case study with them.

- A film has a key frame at least every five seconds, and each is a place to jump to.
- The index comes before the frames. With the index at the end, where most tools put
  it, WebKit failed when a visitor jumped ahead at once; the invariants test checks
  each file.
- The words in the picture are large enough for a phone, and the colours are the dark
  theme's, copied into `draw.js`.
