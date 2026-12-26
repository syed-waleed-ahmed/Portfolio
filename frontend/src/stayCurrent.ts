// A visit always asks the host for the page (public/_headers), so it gets the
// latest version. A page the browser did not ask for again is the exception:
// one left open in a tab, or brought back by the Back button or a restored
// session. When such a page is looked at again it compares itself with the
// live one, and reloads if the site has changed since.
//
// Never in circles, since a reload is none of these, and never over a message
// someone has begun to write.
const AWAY = 60_000; // milliseconds out of sight before it is worth asking

const versionOf = (page: Document) =>
  [...page.querySelectorAll("script[src^='/assets/'], link[rel=stylesheet][href^='/assets/']")]
    .map((file) => file.getAttribute("src") ?? file.getAttribute("href"))
    .join();

const writing = () =>
  [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]), textarea")].some(({ value }) => value !== "");

async function compare() {
  const answer = await fetch(location.pathname, { cache: "no-cache" });
  const live = versionOf(new DOMParser().parseFromString(await answer.text(), "text/html"));
  if (live && live !== versionOf(document) && !writing()) {
    // The visitor goes on reading: no opening film (public/opening.js).
    try {
      sessionStorage.setItem("updated", "");
    } catch {
      // Storage is off: then the film plays.
    }
    location.reload();
  }
}

export function stayCurrent() {
  const check = () => void compare().catch(() => {}); // offline: it stays as it is
  let hidden = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hidden = Date.now();
    else if (hidden && Date.now() - hidden > AWAY) check();
  });
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) check();
  });
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (visit?.type === "back_forward") check();
}
