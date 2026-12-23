// For a page whose own script did not load. A new version takes seconds to
// reach every location, so a browser that asks in between can be told that the
// script does not exist, and can remember it. This asks for the page's scripts
// again, past the browser's cache, and once they are all there reloads the
// page, because a browser may remember the failed import as well.
//
// Never in circles: it leaves a page alone that is itself the result of a
// reload. The prerendered page can be read either way.
export async function startOver(reason: unknown): Promise<never> {
  const scripts = document.querySelectorAll<HTMLLinkElement>("link[rel=modulepreload]");
  const answers = await Promise.all([...scripts].map(({ href }) => fetch(href, { cache: "reload" })));
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (answers.every(({ ok }) => ok) && visit?.type !== "reload") location.reload();
  throw reason;
}
