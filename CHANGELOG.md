# Changelog

Notable changes, newest first, in the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format, with [semantic versions](https://semver.org/spec/v2.0.0.html). The site deploys continuously from `main`; a version marks a milestone, tagged `vX.Y.Z` with a GitHub Release. Entries before 3.0.0 are condensed to their summary lines; the full notes are in each GitHub Release.

## [Unreleased]

## [5.1.0] - 2026-12-26

The page on a phone, a portrait made of the code behind it, a glass bar that holds every way round the site, and a new beginning and end.

### Added

- **A way into the project being read.** While the home page is at a project, the glass bar has a button to its case study, which changes with each project.
- **A way home of its own.** On a case study and on the 404 page a drop of glass before the bar leads to the home page, and the bar holds only what the page itself has.
- **A way back to the project before.** A case study has Previous beside Next in the glass bar, as wide as each other. The first has no Previous and the last no Next, where the next one after the last used to be the first again. The page slides in the direction it is gone in.
- The theme and the language in the bar answer the pointer: a light goes from one to the other, the small world rolls, and the language comes up.
- **An end to every page.** One line, "EOF. you read all of it. respect.", with a net under it: the caret tries to fall once more, is thrown back, and the line jumps as it lands. Each case study has a line of its own.
- The 404 page has the glass bar too.
- A picture of the site in its light theme for the repository on GitHub and the README.

### Changed

- **A new opening.** A cup is filled with every coffee an Italian bar has a name for, until it runs over, and the line under it says "Coffee is never enough." The caret then takes the line to the middle of the window as it wipes it away, and opens into the page from there.
- **A reload leaves the reader where they were.** The opening plays once in a tab, on the first visit to the home page. It used to play on every reload and to begin at the top again.
- **All ways round the site are in the glass bar**, and no longer spread over the page. The buttons that led from one page to another are gone; a project's name is still a link.
- **The bar is one row in the middle of the window**, on every screen. It makes room for the way back to the top and for the way into a project as they come, and closes up again when they go. Nothing stands over it.
- **The bar goes by the rules of a phone's own.** On a touch screen it makes itself small while the page goes down, on a phone to the icon of the part being read, and is whole again on the way up or at a press. The lens stretches with the speed of the finger that draws it, and takes the bar along a little past either end; what is pressed gives way and springs back, and the icon in the lens is larger. On the narrowest phones all the icons are still in the one row.
- **A press in the glass bar is one smooth movement to the part**, near or far, in under a second: what is on the screen gives way, and the part comes in from the side it lies on and settles. A press on another part on the way goes on from there without a stop, and the wheel, a finger or a key ends it at once.
- **The page on a phone.** Under a finger the scenes no longer hold the page: each plays by itself whenever it comes into the window, from above or from below, in a little over two seconds. A tap plays it again, and a finger drawn across takes it along, while up and down still moves the page. A line is written to its end wherever the page has stopped. The page is a third shorter there, and nothing on it waits for the scroll any more.
- **The page flows into a scene and out of it.** It used to slow down for the line, speed up again and then stop dead for the scene. Now it slows down once, the scene drifts into its place while it already plays, and is taken along again as it ends.
- **The caret falls with the page instead of after it.** It no longer shakes, lags or misses its place, on a phone and on a fast screen alike. On the way back up it drops out at the foot of the window and comes in again at its head in one fall. A press in the glass bar brings it down once, on the title of the part it leads to, a line is only written where the caret is, and at the end of a page a finger that draws on sees it try the net again.
- **The scenes are twice as fast with a wheel**, and the page moves on the moment one has ended.
- **The portrait is made of the code behind the page.** As the page opens, the lines that type themselves out in the background rush in from both sides, stop and are the picture, and the background goes on writing. The letters no longer fall into place.
- **From page to page.** A case study slides in and off again evenly from its first moment to its last, and the way back ends where the page was left.
- There is less empty room between the parts of every page.
- On a laptop a case study opens with its facts alone in the window, and the 404 page is whole in it.
- A name in the bar stays in line with the others under the pointer, instead of growing out of it.
- **Contact begins with its own line.** A press in the bar ends at "Enough about me. Your turn." with the form under it, where half of that line used to be cut by the top of the window.
- The introductions, the form and its messages are a little drier in tone, in both languages.

### Removed

- "Goodbye, world." at the end of the home page.

### Fixed

- On a phone the page shook and stuttered at the scenes, most of all in Safari, where the browser's own bars come and go as the page moves.
- The first press on the glass bar was answered late, and pressing one part right after another now goes to the last at once.
- The line in the lens that shows how much of a part has been read was partly full as the part had just been opened. It starts empty now, and is full at the end.
- The icons and names in the bar were a few pixels above its middle.
- The page stopped for up to a fifth of a second where some scenes, the two resumes and a demo film's picture were drawn for the first time.
- The icon of the first section could vanish from the bar while the page was read.
- The other theme began to spread a third of a second after the press. It answers at once now, and fills the window sooner.
- The glass bar let the text under it through unfrosted, so that words ran across its icons.
- A tap in the bar no longer flashes a grey box over the glass, and holding a finger on it no longer opens the browser's preview of the link.
- A scene's film that arrives late over a slow connection no longer breaks into a scene that has already played.
- After a change of language the browser's Back could lead to the page it was pressed on. It leads to the page before.
- The sitemap names English as the default language, as each page already does.
- Diagrams were cut at the right on a small laptop, and some of their labels lay on the lines.
- On paper the portrait was pale pink from the dark theme, and a heading could stand alone at the foot of a page. The photo is printed now, and the home page takes two pages less.
- Without JavaScript the form on the Italian page was answered in English.

## [5.0.0] - 2026-12-26

A new design, the whole site in Italian too, and a film of every project in use.

### Added

- **Italian.** Every page exists in Italian as well as English, case studies and contact form included, at the same address under `/it/`. The site opens in the language the visitor's browser asks for, and a switch leads to the other and is remembered. Search engines are told of both.
- **An opening film.** The caret comes down on an empty window and writes "It works on my machine. The coffee machine." while a cup fills with espresso, letter by letter; then it wipes both away and opens into the page. It plays on the first visit and on every reload, for less than five seconds, and the page waits until it is over. Escape ends it. It does not play for a visitor who asks for less motion or less data, follows a link to a section, or comes back from a case study.
- **A portrait in words.** It is set in the words of the projects: the letters come down like rain and pile up into the picture. Pointing at a part of the claim lights the words that are evidence for it, and the pointer uncovers the photo.
- **Scenes the scroll plays.** Between two sections, and under each job, one scene explains a thing of the trade as a thing everyone knows: how a language model guesses the next word, what a badly asked database does, whether the pole of a traffic light counts. Each goes at the pace of the scroll and goes back with it.
- **Plaster films.** A row of dominoes, a rubber duck and the tower of Pisa stand between the sections, and one figure for each project on its case study. They are drawn in the letters of the text beside them, and the scroll plays them, forwards and backwards.
- **One caret.** It comes down from above on each part of the page as the visitor gets to it, also on the way back up, and writes the line over each scene, with a word it takes back first.
- **A demo film for all six projects**, in English and in Italian: half a minute without sound that shows how to use the project, step by step, then three figures with their caveats and what it is built with. Five are recordings of the real project from December 2026. RemindrAI's is a drawing and says so, because the product is private.
- **A cup of coffee** beside About, as full as what is left to read.
- **An end to the home page.** "Goodbye, world." falls into place letter by letter, and the caret tries to leave.
- The resume in Italian beside the English one, two sheets of paper that slide out with the scroll. Both open from Google Drive.
- A switch for the light and the dark theme, a small world in the bar at the foot of the window. The site still opens in the theme of the visitor's system, and remembers another choice.
- Each project on the home page shows what it does in a small scene made of characters, beside one plain sentence, for a reader who does not write code. Each job starts with such a sentence too.
- A programmer's comment under the titles of the sections, the jobs and the projects, on the 404 page, at the foot of every page and in the console.
- Behind every page, code types itself out. It keeps clear of the text and rests within five seconds, until the visitor moves. On the home page it is read into the portrait.
- The letters of a message that has been sent leave the form and fly into the envelope beside it.
- The scroll bar and the pointer are drawn in the colours of the theme, in browsers that allow it.
- A case study slides in over the page the visitor comes from, and so does the next one; on the way back it slides off again. This is for browsers that can do it.

### Changed

- **New case studies.** All six have the same parts in the same order: the project in short, how to use it, how it works, whether it works, and what it cannot do. Each part is plain first. The architecture, the decisions, the tables and the method are folded under it, for whoever builds such things. `#demo` leads to the film.
- **A glass bar at the foot of the window** takes the place of the header and its phone menu. On the home page it holds the sections; on a case study the way back to all the work, the film, how it works, the results and the next project. A lens in it goes with the page from part to part, shows how much of one has been read, goes at once to what is pressed, and can be drawn along the bar to go somewhere. While the page is read the names fold away and leave icons, and they are back as soon as a pointer rests on one; on a phone there are icons only, with the name over the finger. What is under the pointer comes up, with a light in the glass. Beside it are the switches for theme and language, and a way back to the top.
- **New colours.** The dark theme is coral on near-black and wine, the light theme raspberry on near-white and coral, so each is the other turned round and what can be pressed stands out. The page goes from one of a theme's two grounds to the other as it is scrolled, and the next colour spreads through the code behind it. The social cards are redrawn in the new colours.
- The home page shows the experience first, then the projects, then About and Contact. The first screen is the greeting, the claim and the portrait; availability, place, work authorisation, languages and the resume stand together after the projects.
- The wheel of a mouse goes at most one and a half windows a second, slower through a scene and slower still while the caret writes a line, so that a flick does not skip them. The keys, the scroll bar, a finger and the links are as they were.
- The contact section has the form first, with email, LinkedIn and GitHub as large panels beside it. Cloudflare's check for bots shows itself only when it asks the visitor for something.
- An error in the contact form is a word or two on the line of the field's name, so the form keeps its size and the button its place.
- The link to a case study is a button on the home page.
- The text of the whole site is plainer and shorter.
- A link to a part far down the page is there in a moment, instead of scrolling past everything in between.
- The 404 page says what it has to say in a wall of code.
- A page left open in a tab, or brought back by the Back button, is replaced by the current version once the site has changed, never while a message is being typed.
- The home page gives the level of Italian as "A2, verso B1" (A2, moving towards B1) instead of "elementary", as the CVs state it.
- The link to the resume leads to a new file on Google Drive.
- The home page counts 55 pull requests by others reviewed instead of 54.
- The privacy note says that the browser remembers a chosen language and theme, and that the choice is not sent anywhere.
- A deploy that fails its checks on the live site is taken back by itself.

### Removed

- The header, the phone menu, and on the case studies the list of contents, the path at the top and the links to the previous and the next one. The bar at the foot of the window takes their place.
- The three silent recordings on the Self-Correcting RAG, LLM-as-Judge and AI Workflow Assistant case studies, and the screenshots on all six. The new films take their place.
- The date of the last review, the copyright line and the word "Source" at the foot of every page. One line of code takes their place, and `git blame waleed` leads to the source.

### Fixed

- A message sent again because the answer to the first send came too late reaches the inbox once.

## [4.9.2] - 2026-12-25

### Changed

- The Multi-Agent Research Team case study reports the finished evaluation: on 12 topics, three agents did no better than a single agent with the same model, and used three times the tokens. A table gives the numbers with their intervals, and the page names how weak the citations of both are. It counts 468 backend tests, as the repository runs in CI in December 2026.

## [4.9.1] - 2026-12-25

### Changed

- The LLM-as-Judge case study reports a first check of the judge against human votes: it matched 72% of them on 30 MT-Bench pairs (95% interval 54% to 85%), and the page says what so small a sample does and does not show. It counts 929 tests, as the repository runs in CI in December 2026.
- The home page names the six fixes merged in other projects, one in Google ADK, two in AI Connect and three in Dreamshift, names Arize Phoenix and Microsoft Semantic Kernel as examples of those under review, and counts 22 pull requests open and 54 reviewed.
- The AI Workflow Assistant case study counts 594 backend and 144 frontend tests, as the repository runs in CI in December 2026, and names the check that reads the same orders in ten notations: 510 of 510 figures match.
- The FastAPI Niche Assistant gives its fine-tuning gain as +0.096 (0.051 to 0.141, 81 of 108 items better) instead of +0.102. Its scorer had counted valid code inside numbered lists as broken, which put the base model a little too low. The gain in code validity alone is 0.077 and its interval includes zero.
- The Multi-Agent Research Team case study counts 456 backend and 60 frontend tests, as the repository runs in CI in December 2026.
- The FastAPI Niche Assistant case study says where a cold start gets the model's weights since release 2.4.3: from a checked copy in a GitHub release first, and from the Hugging Face Hub if that copy fails.
- The Multi-Agent Research Team case study gives the demo's current daily limit, twenty runs in total instead of sixty.

### Fixed

- The contact form keeps text typed before the page has finished loading, or put back by the browser after a reload or the Back button. The next key press used to empty the other fields, and a send said they were required.
- The contact form tries again when Cloudflare's check could not load. One lost request blocked the form until the page was reloaded.
- The npm scripts run on Windows in a folder whose path contains `&`. npm's launchers for Vite, TypeScript, ESLint, Playwright, size-limit and Wrangler fail there, so the scripts start each tool through Node.
- A visit in the seconds a deploy takes to reach every location could leave a browser with a script remembered as missing for a year, and with it a page whose contact form did not work. A missing file is no longer remembered, and a page whose own script did not load asks for it again and reloads once.

## [4.9.0] - 2026-12-22

Three case studies show their project at work in a short silent video.

### Added

- The Self-Correcting RAG, LLM-as-Judge and AI Workflow Assistant case studies each show their demo at work in a short silent video. It loads only when played, in every browser, and its caption says in words what it shows.

### Changed

- The LLM-as-Judge case study counts 641 tests and the Multi-Agent Research Team case study 56 frontend tests, as their repositories run in CI in December 2026.

## [4.8.2] - 2026-12-22

The AI Workflow Assistant case study shows its project's redesigned interface, and the About section counts 18 open pull requests.

### Changed

- The About section counts 18 open pull requests in other projects, with the two TensorPass AI Connect fixes of December 2026.
- The AI Workflow Assistant case study shows the project's redesigned interface, in a December 2026 screenshot of a real analysis on the sample dataset.

## [4.8.1] - 2026-12-22

Four case studies show their project's redesigned interface, and the AI Workflow Assistant case study counts its frontend tests again.

### Changed

- The Self-Correcting RAG, LLM-as-Judge, FastAPI assistant and Multi-Agent Research Team case studies show each project's redesigned interface, in screenshots taken from the live demos in December 2026.
- The AI Workflow Assistant case study counts 138 frontend tests, as its repository now runs.

## [4.8.0] - 2026-12-21

After each deploy, search engines that take IndexNow hear which pages changed, and the About section counts 73 reviews.

### Added

- After each deploy the site tells Bing, Yandex, Seznam, Naver and Yep which pages changed, through IndexNow, so they show the new version sooner.

### Changed

- The About section counts 73 reviews on 49 pull requests in OpenInference, Google ADK and Strands, recounted in December 2026; the 16 open pull requests are unchanged.

## [4.7.1] - 2026-12-20

The About section's open-source paragraph gives dated counts of my pull requests and reviews.

### Changed

- The About section's open-source paragraph gives counts as of December 2026: 16 of my pull requests open in other projects, and 70 reviews left on 49 pull requests in OpenInference, Google ADK and Strands.

## [4.7.0] - 2026-12-20

Each case study has its own share card, the home page's heading gives my full name and role, and search engines see when each page last changed.

### Added

- Each case study has its own share card, with its title and subtitle, so a link to one on LinkedIn or in a chat shows which project it is about instead of the home page's card.

### Changed

- The home page's heading gives my full name and role between the greeting and the line on what I build, in the order the social card shows them.
- Each case study tells search engines the day its own content last changed, in the sitemap and in its structured data, instead of the whole site's review date. The links to my LinkedIn and GitHub profiles carry `rel="me"`.

### Security

- The Cloudflare deploy token is a secret of the GitHub `production` environment, which only a deploy from `main` can open, instead of a repository secret that a workflow on any branch could read. It was rolled when it moved.

## [4.6.0] - 2026-12-19

The contact form refuses a message unless Cloudflare Turnstile has checked that a person is sending it, so sending now needs JavaScript.

### Added

- The contact form checks with Cloudflare Turnstile that a person, not a bot, is sending it. The widget sits above the send button and loads only once the form is near the screen; most visitors see it pass on its own, some are asked for a click. The API checks its token with Cloudflare before anything counts against a limit, and refuses a message without one. The Privacy note says so.

### Removed

- Sending the contact form without JavaScript. A post from a page without its script gets a page that says the form needs JavaScript and gives the email address.

## [4.5.0] - 2026-12-19

The site's address is now https://www.syedwaleedahmed.me. Page views are counted with Cloudflare Web Analytics, with no cookie; search engines get fuller structured data; and a Privacy note above the contact form says what happens to a message.

### Changed

- About's Open source paragraph names one fix in each of the four projects, DeerFlow now among them, and links to the full list of pull requests on GitHub instead of naming five.
- The contact form's message box grows with its text instead of scrolling inside a fixed height, and has no resize handle. In a browser without CSS `field-sizing` it keeps its height and scrolls.
- The site's address is `https://www.syedwaleedahmed.me`. The bare domain sends every page, with its path and query, to the same page on `www`, so old links keep working; the canonical links, the sitemap, the structured data and `security.txt` name the new address.
- In search results the home page's description opens with my name. The structured data gives the shorter forms of the name, and marks each case study as an article by me, with the day it went live and a breadcrumb to the home page.
- A case study's title and subtitle, the hero's greeting and claim, and the header's name and role read as separate words to screen readers and search engines. They ran together, as in "AhmedAI".

### Added

- A Privacy link above the contact form opens a short note on what happens to a message: it reaches my inbox through Resend, the site keeps no copy, the time a network last sent one is kept for 15 minutes to prevent abuse, there are no cookies and no tracking, page views are counted without identifying anyone, and an email asks for a message to be deleted. The note opens without JavaScript, and Escape, a click outside it or its Got it button closes it. It replaces the link to the privacy page that 4.3.0 removed.
- Under the message box, a count of the characters typed against the limit of 5,000, which the form already enforced without showing it.
- Cloudflare Web Analytics counts page views, with no cookie and nothing that identifies a visitor. Its beacon is the one script from another host, and the Content Security Policy allows that host and the endpoint it reports to, nothing more.
- `robots.txt` states that the pages may be used for search and for answers in AI tools.

### Fixed

- When an error appeared under one of the contact form's fields, the field beside it stretched to the taller row: its box grew and moved away from its label.

### Removed

- The paragraph in About on the tools I write code with, and the same note in the role line of five case studies.

### Security

- Cloudflare refuses an address that sends more than 20 requests in 10 seconds to the contact API, before the Worker runs. The form's own limits are unchanged.
- A CAA record limits who may issue a certificate for the domain to the authorities Cloudflare uses.
- The redirect from the bare domain to `www` carries the HSTS header: the zone sets it now, with the value the pages already sent.
- Browsers no longer send network error reports to Cloudflare, and Cloudflare no longer has leave to rewrite the email address in a page.
- `main` takes changes only through a pull request whose tests and secret scan have passed.

## [4.4.0] - 2026-12-19

Sharp case study screenshots, and the fixes from a security audit of the site, its contact API and its delivery pipeline. The audit found nothing of high or medium severity.

### Changed

- Case study screenshots are sharp. Each was taken again from its project's live demo at two or three device pixels to one, and RemindrAI's was drawn again from the thesis poster; each is served up to 1920px wide. The old files were 712 to 960px wide and were stretched across a figure up to 968px wide, more so on a dense screen.

### Fixed

- The browser was told that a case study figure is 736px wide when it is up to 968px, so it chose a file too small for the space.
- A message of the full 5,000 characters in a script outside Latin was refused as too large: always when the form posted without JavaScript, and for Chinese, Japanese or Korean text with it too. The body cap is 64 KB, which holds the longest message the fields allow.

### Security

- The contact form sends at most fifty messages a day from all senders together, on top of five per sender per quarter hour. Each address had its own five, so a sender with many could fill the inbox and use up the mail provider's allowance.
- An address that carries a display name, a second address or invisible characters is refused, and a subject can no longer reverse the direction of its own text.
- The API answers with an HSTS header of its own, reads a body only as far as its cap, and treats a honeypot field holding anything but empty text as filled. An IPv4 address written as IPv6 keeps its own quota.
- Wrangler runs from a lockfile of its own, so every package in the deploy step is pinned by hash, and is updated to 4.173.1: the version pinned before had a known high-severity advisory in a dependency it uses for local development. Workflows install packages without running their install scripts, and the Cloudflare token is visible to the publish step only.
- Cloudflare's per-request log of API calls, which records the caller's address and headers, is switched off; the Worker's own log lines name events only.

## [4.3.0] - 2026-12-19

The privacy page and the search are removed. The old privacy address leads to the home page, and everything the search listed is still linked from the pages.

### Removed

- The privacy page, with its link in the footer, its entry in search and the sentence above the contact form that pointed to it. Its address, `/privacy/`, leads to the home page.
- The search: the Search button in the header, the Ctrl K shortcut and the dialog they opened. Everything it listed is still linked from the pages themselves: the sections from the header, the case studies from Work, each project's source and demo from its case study, and the contact links from Contact and the footer.

## [4.2.0] - 2026-12-19

A usability pass over the rendered pages: section headings stay in view as designed, the layout holds between tablet and laptop widths, and a case study has a contents list on a phone, readable diagrams on a small screen and a link to the study before it.

### Added

- Each case study ends with links to the previous and the next one, side by side on a wide screen. It had a link to the next only.
- On a touch screen the search dialog has a Close button beside its field. The only visible instruction was "Esc to close", on devices with no Escape key; a tap outside the dialog still closes it too.
- On a phone or tablet a case study opens with its contents in a fold-out list above the article. Below 1024px the list beside the article was hidden and nothing replaced it, on pages ten or more screens long on a phone.
- A project's name is a click target for its case study: the "Case study" link stretches over it, so each project still has one link for a keyboard or a screen reader.
- In browsers with CSS scroll target groups (Chromium 140 and later), the header marks the section being read and a case study's contents list marks the current heading, with no script. Other browsers show both unmarked, as before.
- A tap outside the open phone menu closes it, without a script.

### Changed

- Running text keeps a measure of 70 to 80 characters. `--measure` was `68ch`, which this typeface fills with 82 to 91 characters on a case study.
- Project and role rows, the About and Contact splits and the skills grid lay themselves out by the width of their section's column, with container queries, not by the screen's. Section headings move beside their content from 1152px, not 1024px, and the header's links appear from 1024px, not 896px.
- On a phone a pipeline strip runs down the page, one step per line, where it wrapped into a staircase of one and two steps.
- Notes that are sentences (under each skill group, and above the contact form) are set in the text face, not the monospace, which is kept for labels, dates, names and steps.
- A case study's callout is marked by the same accent rule in the margin as a project's result on the home page, where it was a white box with one coloured edge.
- The header is opaque. Text scrolling under the translucent, blurred bar showed through as a smear.
- Buttons darken their outline while pressed, form fields and the palette's search show the accent colour's caret, and wrapped link rows sit closer together.
- A link's or a button's hover colour eases in and returns at once when the pointer leaves; it faded both ways. The transition is now declared on the hover state, because one declared at rest runs in Chromium when the stylesheet arrives after the page and the element is inside a size container, which the new container queries would have turned into links fading in from the browser's blue on a slow connection.
- A diagram is never drawn narrower than 800px (50rem), so its smallest labels stay near 10px. At 1024px and below it was scaled to the column or to 608px, which put those labels at 7 to 9px; it now scrolls sideways in its frame there, as it already did on a phone.
- On a touch screen the search dialog no longer shows its row of keyboard hints, which took two lines of a small phone.

### Fixed

- Section headings on the home page stay in view beside their content on a desktop, as `docs/design.md` has always described. Each was stretched to its row's height, so it had no room to stick and scrolled away with the first screen.
- Between 1024px and about 1200px a project's summary, pipeline and result shared a column 287px wide beside two others, about 30 characters to a line.
- Between 896px and about 975px the header's contents were wider than the header: Search sat in the page's margin, and at 900px the page scrolled sideways.
- The shortcut hint in the Search button no longer wraps onto two lines at 1024px.
- On a phone the caption of a table wider than the screen wraps to the frame and stays in view. It was as wide as the table, so its first line ran off the edge and had to be scrolled to.
- Tap targets under 44px on a phone: the name in the header (28px tall), the Search and menu buttons (41px wide), the footer's links (20px tall) and the case study link under a role (22px tall).

## [4.1.6] - 2026-12-17

About gains an Open source paragraph and the AWS courses.

### Added

- An Open source paragraph in About: the fixes sent to Arize Phoenix, OpenInference and Google ADK (three), linked to their pull requests and marked as under review, not merged, and the pull request reviews on OpenInference, Google ADK and Strands, without a count that would go stale.
- AWS courses (2026) in About's Education list, as "AWS AI, Bedrock and cloud courses": the AI Practitioner learning plan, Building Generative AI Applications Using Amazon Bedrock, the ML Engineer Associate curriculum overview and Cloud Practitioner Essentials. They are course completions, as the CVs list them, not AWS certification exams. The entry fits the 87 kB home page budget with 4 bytes to spare.

### Changed

- The README's AI Workflow Assistant row no longer says every figure is traced: figures in the findings are checked and untraced ones are flagged, as the case study says.
- `.gitignore` also covers private keys and certificates, machine-local tool settings, editor and OS files, logs, and the caches and build output of the project's toolchain.
- Dependencies: the frontend's development dependencies take their latest minor and patch releases, `vite` 8.4.1, `@vitejs/plugin-react` 6.3.1, `@playwright/test` 1.65.2 and `globals` 17.15.0 (#120), and CI's `actions/setup-node` moves to 7.2.0 (#119).

## [4.1.5] - 2026-12-14

Every project claim was checked again against its source: results regain their caveats, figures that moved follow their repositories, and experience follows the CVs.

### Fixed

- Project claims follow their sources again, checked against each repository, the thesis and the CVs on 2026-12-14. RemindrAI's 92-case evaluation is called author-written, its memory is per conversation, and its 22 sends are on the live deployment over a year rather than during the pilot. Self-Correcting RAG's load test is local, its self-correction result comes from eight answerable questions, and its hard-set note names the two modes run at k=3. The FastAPI Niche Assistant reports two live answers of 14 and 26 seconds instead of a typical range, and drops a limitation that no longer holds (the base model's per-item scores are committed). The Multi-Agent Research Team's recorded run retrieved nine sources rather than citing them, and a deploy gives running jobs about 80 seconds. The AI Workflow Assistant's request budget is 7,600 tokens.
- Self-Correcting RAG and LLM-as-Judge give their July 2026 rebuild in the period, like the other projects rebuilt then.
- Experience follows the CVs: RemindrAI's retries deduplicate per channel, and the Jubilee rotation covered development, databases and security operations.

## [4.1.4] - 2026-12-11

Two project claims follow their sources again: the Niche gain is given with the current scorer, and RemindrAI's card matches its case study on retries.

### Changed

- The FastAPI Niche Assistant gives its fine-tuning gain with the current scorer, +0.102 (0.057 to 0.147, 82 of 108 items better), and the training run's +0.114 beside it, as its model card does since that repository labelled every figure with its scorer. The case study says what re-scoring changes: retrieval's effect becomes -0.007, and the code-validity gain's interval reaches zero.

### Fixed

- RemindrAI's card no longer says a retry never sends twice to the same channel; like its case study, it says a retry skips every channel already recorded as sent.

## [4.1.3] - 2026-12-10

Project claims follow the CVs as re-audited on 2026-12-09.

### Changed

- Claims follow the CVs as re-audited on 2026-12-09. RemindrAI's delivery is described as retry-safe, not at most once, and a retry is said to skip channels already recorded as sent. The AI Workflow Assistant checks the figures in a report's findings and flags the ones it cannot trace, rather than tracing every figure. The Multi-Agent Research Team checks report links against the URLs the search returned and flags the rest. The Fruugle role states its hours, about 240.
- Dependencies: the Wrangler pin moves to 4.168.0 in every place the invariants test checks (#107), and the frontend's development dependencies take their latest minor and patch releases, including `cross-spawn` 7.1.2 and `minimatch` 11.0.10 (#106, #108, #109).

### Fixed

- The README's quality-checks line gives the contrast rule the invariants test applies: 7:1 for text in both themes, with a 4.5:1 floor for the success and accent colours on the sunk surface (#111).

## [4.1.2] - 2026-12-03

Experience follows the audited CVs, and one project figure counts what its test covers.

### Changed

- Experience follows the CVs as audited on 2026-11-29: each role is titled by the work done and keeps its classification (the thesis role is "AI Software Engineer, Master's thesis internship", Fruugle is "Machine Learning Intern, part-time", Jubilee is "Technology Trainee, software and data"). The Fruugle result names what it was measured on, a balanced held-out set of product pairs, and its proposed matches are described as awaiting review.

### Fixed

- AI Workflow Assistant's isolation result counts routes, not requests: its test sends 17 requests as another user to 14 routes, so the card and the case study now say 14.

## [4.1.1] - 2026-11-28

Follow-ups to 4.1.0: the home page says each thing once, links use plain names, and the address bar stays clean.

### Changed

- Nothing on the home page is said twice: the first screen no longer restates the thesis project or the case-study promise that the sections below give, so it fits on one screen with the facts row, and About no longer repeats the traineeship's wording from Experience. The Research Team case study's opening paragraph no longer repeats its summary.
- The resume is linked from the header only, no longer also from Contact and the command palette, and links use plain names: "Source" in the footer and "Case study" in Experience.
- The address bar stays clean: a section link, a case study's contents or the skip link scrolls to its target without adding `#contact` or similar to the address, and an address that arrives with one opens at that section and drops it.

### Fixed

- The review date in the footer, the privacy page, the sitemap and the structured data names 2026-11-26, the day the copy above last changed, instead of the day before.

## [4.1.0] - 2026-11-26

Follow-ups to 4.0.0 from a re-audit of the live site.

### Added

- `/.well-known/security.txt` (RFC 9116), naming the private vulnerability report and the email address.

### Changed

- The first screen has no buttons again, as asked before 4.0.0 brought two back.
- On a phone the featured project leaves its pipeline to the case study, like the other five.
- Each page downloads only its own code: a case study or the privacy page no longer loads the home page's, and every page preloads its chunk instead of waiting for the main script to ask for it.

### Fixed

- An address without its trailing slash, such as `/work/remindrai`, redirects permanently (301) instead of temporarily.

## [4.0.0] - 2026-11-26

A rebuild of the site's content, design and contact service, following an independent audit of 3.0.0.

### Added

- A case study for each project at `/work/<slug>/`: the problem, an architecture diagram, decisions and their costs, the evaluation with its limits, and next steps, each a prerendered page with its own metadata.
- Paired bootstrap intervals for the retrieval comparison in Self-Correcting RAG and the fine-tuning comparison in FastAPI Niche Assistant, computed from each project's per-item results.
- A privacy page that describes what the site does with data.
- A light theme beside the dark one, chosen by the system setting.
- Work authorisation and language levels on the first screen, as the CVs state them.

### Changed

- A new design: an editorial layout with text navigation, numbered sections and no text under 14px, replacing the template-derived dock, blur-fade reveal, pointer light and dot field. The greeting stays as the opening line; the heading now says what the work is.
- Experience follows the current CVs: the thesis role is an internship, Fruugle covers seven chains and was part-time, and H-FARM's assistant is a pilot tenant.
- Project results carry their caveats: a recall gain that rests on two questions, a fine-tuning gain measured against the untuned base model, author-written evaluation sets, and no human-label validation for the judge. Test counts no longer headline a project.
- Skills are split into those the work shows and those familiar from coursework or a traineeship; tools no CV supports are gone.
- The command palette ranks results itself. cmdk 1.1.1 could not reorder its groups, so a search for "rag" selected a section instead of the project.
- The contact form posts to the site's own origin, a Cloudflare Worker with an exact per-client rate limit in a Durable Object, and works without JavaScript. There is no cold start, no CORS and no second host.
- The frontend is strict TypeScript, type-checked in CI.
- The content security policy allows no inline script or style.
- The issue chooser no longer lists the security report twice, and release notes read as paragraphs.
- Tables and diagrams that scroll sideways on a phone can be reached and scrolled from the keyboard, are named for screen readers, and show a shadow at the edge that has more.
- The contact API checks a message before counting it against the rate limit, so fixing a typo never locks anyone out, and it sends nothing if the limiter cannot answer. Without JavaScript the browser checks the fields first, and an error page points back to the form.
- A project's title on the home page is no longer a second link to its case study.

### Fixed

- Case-study wording a second review found loose: the ONNX memory comparison in Self-Correcting RAG, which question's labelling favours dense retrieval, how RemindrAI's evaluation cases are scored, and each project's real dates.

### Removed

- Google Analytics, and with it every cookie and third-party request.
- The Express backend on Render and its Postman collection.
- The globe, the contribution graph with its weekly snapshot commit, and the skill-mark sprite.
- The ten-document backend audit and its self-issued certification. Its lasting finding, a rate limiter that counted proxies, does not apply on the Worker.
- `humans.txt`, the code of conduct, the pull-request template and two issue forms.

## [3.0.0] - 2026-11-24

### Changed

- The page was redesigned.
- The styles of everything below the hero are a stylesheet of their own.
- Print rules are a stylesheet of their own.
- The form field border is stronger.
- The contact email's header keeps its indigo for the first 60%.
- `.visually-hidden` no longer uses `!important`.

### Added

- The MemorAIz Onboarding Assistant in Experience.
- Tests for the redesign.

## [2.6.4] - 2026-11-22

### Fixed

- The structured data now validates cleanly.

## [2.6.3] - 2026-11-22

### Added

- The projects as structured data.

### Changed

- Search results and link previews name the work and the city.

## [2.6.2] - 2026-11-22

### Changed

- The title is now AI Software Engineer everywhere.

## [2.6.1] - 2026-11-20

### Fixed

- On Apple devices the dock's Search tooltip stood three lines tall.
- One card picture was larger than its source, against the rule.

### Changed

- ESLint checks the frontend's `.mjs` files.
- The weekly link check reads the whole of `docs/`.
- The rate limiter is configured with `limit`.
- Documentation corrected against the code.

### Removed

- Code that did nothing.

## [2.6.0] - 2026-11-20

### Fixed

- The contact form's rate limit counted all visitors together.
- A crafted subject or address could make the API answer `500`.
- A send could wait on Resend for five minutes.

### Changed

- Render deploys the backend only after CI passes.
- The backend's build installs production packages only.
- **An address holding a control character or an unpaired surrogate is
- The boot log names configuration that would fail silently.

### Added

- Tests for what could break without one noticing.
- An audit of the backend.

## [2.5.0] - 2026-11-19

### Added

- CrewAI and LiteLLM in Skills.
- An 840px portrait for high-density wide screens.
- A check of the live site after every deploy.
- The browser suite can run against a deployed origin.

### Changed

- The frontend deploys to Cloudflare Workers, and only after CI passes.
- Multi-Agent Research Team takes Campaign Forge's place in Projects.
- A new portrait.
- The AI Workflow Assistant's picture is re-cut.

### Fixed

- HTTPS is enforced again after the host move.
- Project pictures are chosen for their real width.
- The Projects subtitle no longer mentions university or robotics work.

### Removed

- **The previous host's default address is no longer an allowed

## [2.4.4] - 2026-11-15

### Changed

- AI Workflow Assistant takes the TIAGo card's place in Projects.
- The FastAPI Niche Assistant card follows its Qwen release.
- Self-Correcting RAG's test count is 347.

## [2.4.3] - 2026-11-14

### Changed

- Skills add llama.cpp, Google Cloud Run and Cloudflare Workers.

## [2.4.2] - 2026-11-14

### Fixed

- The hero's text is the first paint on a phone, not a fade later.
- Phones fetch a portrait their size.

### Changed

- Checked in the owner's own Chrome and with PageSpeed Insights.

## [2.4.1] - 2026-11-14

### Fixed

- Project pictures no longer break in a browser without AVIF.
- A Windows contrast theme no longer hides the two selected states.

### Changed

- The site was checked outside Chromium for the first time.
- Load speed since 2.1.4 was measured, not assumed.

## [2.4.0] - 2026-11-14

### Changed

- The colours are one system of named roles.
- A technology tag looks the same everywhere.
- Outlined controls share one hover.
- Project pictures rest a step dimmer.
- Pills and tooltips use an inverse pair of tokens.

### Added

- A warning colour, for failures that are not the visitor's.

### Fixed

- **An invalid field's border is easier to see than a valid one's,

## [2.3.1] - 2026-11-14

### Changed

- Stronger colour contrast across the page.

### Fixed

- Contact form fields have a visible boundary.

## [2.3.0] - 2026-11-14

### Added

- A picture on every project card.

### Changed

- The FastAPI Niche Assistant replaces the connecting-rod card.

## [2.2.0] - 2026-11-13

### Added

- Brand marks on the skill tags.
- A light under the pointer on project cards.

### Fixed

- Skill tags align on their text.

## [2.1.4] - 2026-11-12

### Changed

- Every Markdown document was reviewed against the code.

### Fixed

- The frontend's `engines` range matches Size Limit's.

## [2.1.3] - 2026-11-12

### Changed

- The GitHub activity snapshot is refreshed by hand.

### Fixed

- The footer's source link meets the touch-target floor.

## [2.1.2] - 2026-11-12

### Fixed

- The MemorAIz dates now match the resume and the GitHub profile.

## [2.1.1] - 2026-11-11

### Changed

- Skills and crawler data follow the re-synced projects.
- The Projects subtitle mentions the live demos.

## [2.1.0] - 2026-11-11

### Added

- Live demo links on project cards.

### Changed

- Three project cards re-synced with their repositories.
- The Bachelor's thesis card is removed.

### Security

- `minimatch` moves to 11 under ESLint.
- **The invariants test found the inline analytics script by its

## [2.0.0] - 2026-11-10

### Added

- Open-source repository structure.
- Command palette.
- GitHub contribution graph.
- Globe.
- Together these add about 2 KB of gzipped JS to the first load. Largest
- Build-time prerendering.
- Frontend content tests.
- Repository invariants.
- A build gate on the host.
- Bundle budgets.
- Browser tests.
- Backend linting.
- Weekly link check.
- Contact form: native `required`, `autocomplete` and `maxLength` matching
- A direct-contact column beside the form (email, LinkedIn, GitHub,
- `ExternalLink` component: every off-site link gets the same `rel` and
- Named landmarks: each section is `aria-labelledby` its
- 320px portrait variants (`Profile-320.{avif,webp}`, 19 KB and 27 KB)
- An About figures band.
- `docs/` documentation set: architecture, API reference, development,
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1) and
- Postman CORS folder covering the preflight from an allowed and a
- `docs/development.md` gained a Dependencies section: the per-workspace
- `Computer Vision` and `Robotics` join the `Person` schema's

### Changed

- The three manifests move to version 2.0.0 together (the frontend's
- Visual redesign on the same identity.
- Layout redesign.
- Hero keeps the "hi, Waleed here." greeting and caret, now followed by
- The Interests section is folded into About as "Roles I'm targeting".
- Skills is a definition list rather than six cards. Twilio and Upstash
- In-page links (the dock, "View projects" and the skip link) go through a
- The reading-progress bar is a CSS scroll-driven animation instead of
- Scroll reveals only affect content below the fold, and only after
- `ErrorBoundary` wraps each section separately and offers a page reload;
- Printing is now one token override in `tokens.css`. Stat figures, degree
- The social card and 404 page use the new font and
- `index.html`: shorter meta description, non-standard `language` and
- `vite.config.js` drops `build.target: "es2018"` for Vite's Baseline
- Graduated.
- `sitemap.xml` `lastmod`, the `ProfilePage` `dateModified` and the
- The resume link points at a new Google Drive file, four times over
- The project grid holds six cards. A TIAGo card (autonomous
- Project copy re-checked against the repositories it describes.
- RemindrAI copy re-synced.
- Site copy rewritten to remove the tells of machine-written prose: the
- Contact API: a tripped honeypot answers exactly as a send does.
- The backend suite grows from 9 to 18 tests in two files.
- Postman requests renamed to a single convention, and the collection
- CI runs four jobs: `frontend` (lint, content tests, repository invariants,
- Dependencies brought up to date in both projects. Two were majors,
- `README.md` restructured as an entry point and documentation index, with
- `SECURITY.md` scoped to disclosure policy, with implemented controls moved
- Both `.env.example` files rewritten as sectioned, fully annotated
- Local development standardized on port 5000, which is what the README,
- `dotenv.config()` runs with `{ quiet: true }`, so the banner dotenv prints
- Two hard-coded colours, the faint ring round a skill tag and the
- PR template covers the changelog, the Postman collection and

### Removed

- Bootstrap and PurgeCSS.
- Section code-splitting, `LazyMountSection`, the
- Decorative icons on card headings, Skills groups and contact form
- `frontend/public/fonts/ntr-latin-400.woff2`.

### Fixed

- Contact form.
- Printing left content the visitor had not scrolled to blank, since it
- `Reveal` and the contribution graph read only the first entry of
- The contribution graph drew one more week than it had measured for,
- The dock's Home link scrolled to the hero, cutting off the masthead and
- The globe's WebGL check ran on every screen, so phones, where the globe
- The project cards never faded in: their own `transition` (for the
- On Apple platforms the Search tooltip drew the Command key as U+2318,
- The graph's "View profile" link gets the full tap-target
- A malformed JSON body got a generic `500`. It now gets `400` "Malformed
- `backend/.env.example` shipped placeholder values for the three
- The notification email's "Received" time was in the server's time
- Comments that had drifted from the code: `portfolio.js` named a navbar as
- Documentation brought back in step with the code: the frontend test count
- The focus ring set `border-radius` on focus, squaring off circular
- A project highlight box stretched to the height of its row
- Below 576px the hero's Bootstrap row overflowed the viewport by 12px on
- The contact form comment cited a 5000-character cap in `validate()` that
- A non-JSON error response (a proxy page during a Render cold start)
- The RemindrAI copy had the agent chatting over email.
- The documented CSP hash command produced a wrong hash on Windows.
- Three documents described a `featured` project flag.
- `docs/architecture.md` omitted `SectionHeader` from the
- The `404.html` style comment pointed at `.hero-cta-primary`, a class that
- Contact tests in the Postman collection report a `429` as skipped rather
- Documented backend security headers now match what Helmet actually
- Documented CORS behaviour corrected: a disallowed origin receives a

### Security

- GitHub's own protections are on.
- The notification email's reply links could be rewritten by the sender.
- The error handler logged a rejected request body's whole error, to
- The CSP's `font-src` is `'self'` alone; nothing loads a `data:`
- Every GitHub Action in every workflow is pinned to a full commit SHA, with
- Dependabot waits seven days after a release before proposing
- High-severity `body-parser` advisory (GHSA-27r3-jxmh-p828, denial of
- Critical `proxy-addr` advisory.
- `ip-address` advisories under `express-rate-limit`, resolved in the
- Two transitive advisories cleared in the lockfiles alone, needing
- High-severity `nanoid`, `brace-expansion` and `source-map-js` advisories

## [1.0.0] - 2026-07-15

### Added

- Honeypot field on the contact form, answered with the same `200` a real
- Single button system (`.btn-outlined` with `--accent` and
- Reproducible 1200x630 social card generated by
- Postman coverage for the 16 KB body cap and the

### Changed

- Navy palette, NTR typography and a flatter layout; every colour moved to
- Portrait served at 2x its display slot, sized top-down from the circle
- Images revalidate on every visit so a swapped photo is never served
- Node moved to 24 after 20 reached end of life; CI reads the version
- Dependabot stopped ignoring GitHub Actions majors, which had

### Fixed

- Anchor jumps land on the correct section, with smoother
- Email template ink matched to the site

## [0.6.0] - 2026-06-28

### Added

- RemindrAI (MemorAIz) featured across experience, projects and
- Production Postman environment and live-API test
- Root scripts driving both workspaces, and `node --watch` for backend
- README

### Changed

- Hardened `.gitignore`; stopped tracking local editor and agent
- HTML-escape hardening in the email

## [0.5.0] - 2026-05-19

### Added

- Postman collection with a full API test
- Branded 404 page and a skip-to-content
- Caching strategy in `_headers`, plus a kill-switch service worker to
- `.editorconfig`, `.npmrc`, `SECURITY.md` and `.env.example`

### Changed

- Components reorganized into `layout/`, `sections/` and `ui/`, with
- Node version pinned consistently across `.nvmrc`, the host's config, CI and
- Dropped `tsparticles` from the

## [0.4.0] - 2026-04-20

### Added

- Centralized data layer in `frontend/src/data/`, starting with experience
- `_headers` file configuring security headers and content types on the

## [0.3.0] - 2026-03-06

### Added

- Contact-form backend: Express API with validation, rate limiting and
- Content Security Policy and security headers, with the inline
- Hero entrance animations in CSS, and PurgeCSS for production

### Changed

- Removed `framer-motion` in favour of CSS
- Analytics deferred to `requestIdleCallback` so it never blocks first
- URLs normalized to the apex

## [0.2.0] - 2025-12-26

### Added

- SEO and performance pass: meta tags, lazy loading, AVIF/WebP
- Health route with a

### Changed

- Email handling moved to Resend, with improved error

## [0.1.0] - 2025-12-05

### Added

- Initial React portfolio: hero, about, experience, projects, skills,
- MIT licence and first

[Unreleased]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v5.1.0...HEAD
[5.1.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v5.0.0...v5.1.0
[5.0.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.9.2...v5.0.0
[4.9.2]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.9.1...v4.9.2
[4.9.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.9.0...v4.9.1
[4.9.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.8.2...v4.9.0
[4.8.2]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.8.1...v4.8.2
[4.8.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.8.0...v4.8.1
[4.8.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.7.1...v4.8.0
[4.7.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.7.0...v4.7.1
[4.7.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.6.0...v4.7.0
[4.6.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.5.0...v4.6.0
[4.5.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.4.0...v4.5.0
[4.4.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.3.0...v4.4.0
[4.3.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.2.0...v4.3.0
[4.2.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.1.6...v4.2.0
[4.1.6]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.1.5...v4.1.6
[4.1.5]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.1.4...v4.1.5
[4.1.4]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.1.3...v4.1.4
[4.1.3]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.1.2...v4.1.3
[4.1.2]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.1.1...v4.1.2
[4.1.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.1.0...v4.1.1
[4.1.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v4.0.0...v4.1.0
[4.0.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v3.0.0...v4.0.0
[3.0.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.6.4...v3.0.0
[2.6.4]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.6.3...v2.6.4
[2.6.3]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.6.2...v2.6.3
[2.6.2]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.6.1...v2.6.2
[2.6.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.6.0...v2.6.1
[2.6.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.4.4...v2.5.0
[2.4.4]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.4.3...v2.4.4
[2.4.3]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.4.2...v2.4.3
[2.4.2]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.4.1...v2.4.2
[2.4.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.4.0...v2.4.1
[2.4.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.3.1...v2.4.0
[2.3.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.3.0...v2.3.1
[2.3.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.1.4...v2.2.0
[2.1.4]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.1.3...v2.1.4
[2.1.3]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.1.2...v2.1.3
[2.1.2]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.1.1...v2.1.2
[2.1.1]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.1.0...v2.1.1
[2.1.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v0.6.0...v1.0.0
[0.6.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/syed-waleed-ahmed/Portfolio/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/syed-waleed-ahmed/Portfolio/releases/tag/v0.1.0
