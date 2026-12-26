// The home page opens with a film (Opening.tsx), once in a tab. Whoever
// reloads the page or comes back to it is in the middle of it and goes on from
// there, and whoever follows a link to a section, or asked for less motion or
// less data, is not kept waiting. Read before anything is drawn, so the page
// neither flashes nor scrolls first.
(() => {
  const root = document.documentElement;
  const arrives = performance.getEntriesByType("navigation")[0]?.type === "navigate";
  let seen = false;
  try {
    seen = sessionStorage.getItem("opened") !== null;
  } catch {
    // Without storage it plays on every arrival.
  }
  if (seen || !arrives || location.hash || navigator.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.dataset.opening = "on";
  // It ends at the portrait, so the page starts at the top.
  history.scrollRestoration = "manual";
  // Should the page's own script never come, the page is shown without it.
  setTimeout(() => root.dataset.opening === "on" && delete root.dataset.opening, 6000);
})();
