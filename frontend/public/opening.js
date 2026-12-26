// The home page opens with a film (Opening.tsx). It plays on the first visit
// and on every reload; not for a visitor who comes back from a case study, who
// follows a link to a section, who asked for less motion or less data, nor
// when the page reloads itself (stayCurrent.ts). Read before anything is
// drawn, so the page neither flashes nor scrolls first.
(() => {
  const root = document.documentElement;
  const type = performance.getEntriesByType("navigation")[0]?.type;
  let seen = false;
  try {
    const itself = sessionStorage.getItem("updated") !== null;
    sessionStorage.removeItem("updated");
    seen = sessionStorage.getItem("opened") !== null && (type !== "reload" || itself);
  } catch {
    // Without storage it plays each time.
  }
  if (seen || type === "back_forward" || location.hash || navigator.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.dataset.opening = "on";
  // It ends at the portrait, so the page starts at the top.
  history.scrollRestoration = "manual";
  // Should the page's own script never come, the page is shown without it.
  setTimeout(() => root.dataset.opening === "on" && delete root.dataset.opening, 6000);
})();
