// What has to be settled before a page is drawn: its colours and its language.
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

  // An English page moves on to the Italian one if that is the language the
  // visitor chose, or, before any choice, the first of the two that their
  // browser asks for. A page in Italian never moves on, so a link to one stays
  // what it is, and so does the page after a click on "English". Without
  // storage a choice could not be kept, so the visitor stays.
  if (root.lang !== "en" || !storage) return;
  const asked = navigator.languages.map((tag) => tag.slice(0, 2).toLowerCase()).find((tag) => tag === "it" || tag === "en");
  if ((kept("lang") ?? asked) === "it") location.replace(`/it${location.pathname}${location.search}${location.hash}`);
})();
