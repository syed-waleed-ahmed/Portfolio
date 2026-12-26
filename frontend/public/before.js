// What has to be settled before a page is drawn: its colours, its language and
// the side it comes from.
(() => {
  const root = document.documentElement;
  let storage = true;
  const kept = (name) => {
    try {
      return localStorage.getItem(name);
    } catch {
      storage = false;
      return null;
    }
  };

  // The colours the visitor chose here, or the ones their system is in.
  root.dataset.theme = kept("theme") ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

  // The pages lie in a row, the home page and to its right one project after the
  // other. On the way to the right a page comes on over the last one, and on the way
  // to the left it goes off again (styles/base.css); in the other language it stays
  // where it is.
  // The dock stays, as a picture of its own, and has the name for that only
  // meanwhile: what has one is cut off from the page behind it, and its glass
  // would have nothing to frost.
  addEventListener("pageswap", ({ viewTransition }) => viewTransition && (root.dataset.turns = ""));
  addEventListener("pageshow", ({ persisted }) => persisted && delete root.dataset.turns);
  // While it slides nothing else is done: the page's own script waits for this
  // (src/main.tsx), or it would hold up the pictures it is drawn with.
  let settle;
  window.settled = new Promise((resolve) => (settle = resolve));
  if (!("onpagereveal" in window)) settle();
  addEventListener("pagereveal", ({ viewTransition }) => {
    if (!viewTransition) return settle();
    viewTransition.finished.finally(settle);
    root.dataset.turns = "";
    viewTransition.finished.finally(() => delete root.dataset.turns);
    const { activation } = window.navigation ?? {};
    const from = activation?.from?.url ?? document.referrer; // an older Safari knows only this
    if (!from.startsWith(location.origin)) return;
    const page = (url) => new URL(url).pathname.replace(/^\/it(?=\/)/, "");
    const [there, here] = [from, location.href].map(page);
    if (there === here || !`${there}${here}`.includes("/work/")) return;
    const home = (path) => !path.includes("/work/");
    const beside = [...document.querySelectorAll("link[rel=prev], link[rel=next]")].find(({ href }) => page(href) === there)?.rel;
    // Only the browser's own buttons lead here from a project further along.
    const further = activation?.navigationType === "traverse" && activation.entry.index < activation.from.index;
    root.dataset.goes = home(here) || (!home(there) && (beside ? beside === "next" : further)) ? "back" : "on";
    viewTransition.finished.finally(() => delete root.dataset.goes);
  });

  // An English page moves on to the Italian one if that is the language the
  // visitor chose, or, before any choice, the first of the two that their
  // browser asks for. A page in Italian never moves on, so a link to one stays
  // what it is, and so does the page after a click on "English", and one the
  // browser's own buttons bring back, or they would lead nowhere. Without
  // storage a choice could not be kept, so the visitor stays.
  if (root.lang !== "en" || !storage || performance.getEntriesByType("navigation")[0]?.type === "back_forward") return;
  const asked = navigator.languages.map((tag) => tag.slice(0, 2).toLowerCase()).find((tag) => tag === "it" || tag === "en");
  if ((kept("lang") ?? asked) === "it") location.replace(`/it${location.pathname}${location.search}${location.hash}`);
})();
