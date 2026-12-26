import { useEffect } from "react";
import { glider } from "@/components/layout/glide.ts";
import { lessMotion } from "@/later.ts";

// Links within a page (the dock's, the skip link) are ordinary fragment links, so they work before the script
// loads. Once it has, this keeps the fragment out of the address bar: a click
// takes the page to the target (glide.ts) and moves focus there, as the browser
// would, and an address that arrives with a fragment is cleaned after the browser
// has scrolled to it. Renders nothing.
export default function InPageLinks() {
  useEffect(() => {
    const clean = () => window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    if (window.location.hash) clean();
    const page = glider();

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash) return;
      const top = url.hash === "#top";
      // Only the home page has something of that name there.
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1))) ?? (top ? document.querySelector<HTMLElement>("main") : null);
      if (!target) return;

      event.preventDefault();
      // From the keyboard it is there at once.
      if (lessMotion() || link.matches(":focus-visible")) page.put(top ? null : target);
      else page.go(top ? null : target);
      target.focus({ preventScroll: true });
    };

    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      page.stop();
    };
  }, []);

  return null;
}
