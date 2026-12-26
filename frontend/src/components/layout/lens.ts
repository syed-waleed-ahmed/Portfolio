import { passage } from "@/components/layout/turn.ts";
import { clamp } from "@/components/ui/ease.ts";
import { whenMoved } from "@/components/ui/moved.ts";
import { lessMotion } from "@/later.ts";

// The lens in the dock lies on the section being read. It goes from one name to
// the next exactly as the page goes from one section to the next (turn.ts), its
// front first, like a drop, and a line in it shows how much of the section has
// been read. To what is pressed it goes at once, and waits there for the page. It
// can also be taken by hand: drawn along the bar and let go, it leads to the
// section it was let go on.

const EYES = 0.55; // how far down the window a reader is taken to look
const HELD = 6; // pixels a press moves before it is a pull
const FLIGHT = 190; // milliseconds to what is pressed
const WAITS = 2500; // and at most there, for a page that is on its way

const between = (a: number, b: number, t: number) => a + (b - a) * t;

interface Part {
  link: HTMLAnchorElement;
  page: HTMLElement;
}

export function follow(bar: HTMLElement, glass: HTMLElement) {
  // The links that stay on this page; the others lead away from it.
  const parts: Part[] = [...bar.querySelectorAll("a")].flatMap((link) => {
    const { pathname, hash } = new URL(link.href);
    const page = pathname === location.pathname && document.getElementById(hash.slice(1));
    return page ? [{ link, page }] : [];
  });
  if (!parts.length) return;
  const still = lessMotion();
  let frame = 0;
  let on: HTMLAnchorElement | undefined;
  let shown = "";
  let pull: { from: number; id: number; held: boolean } | null = null;
  let pulled = false; // and the click that ends the pull is still to come
  let sent: { link: HTMLElement; until: number } | null = null; // here, the page still on its way
  let flight: { left: number; right: number; at: number } | null = null; // and on its own way there

  const lay = (left: number, right: number, shown = 1) => {
    glass.style.left = `${left}px`;
    glass.style.width = `${right - left}px`;
    glass.style.opacity = `${shown}`;
    glass.toggleAttribute("data-on", shown > 0);
  };

  // To what was pressed, its front before its back.
  const fly = (link: HTMLElement) => {
    const [left, right] = [link.offsetLeft, link.offsetLeft + link.offsetWidth];
    const t = flight ? Math.min(1, (performance.now() - flight.at) / FLIGHT) : 1;
    const [front, back] = [1 - (1 - t) ** 4, t * t * (3 - 2 * t)];
    const ahead = flight && right > flight.right;
    lay(between(flight?.left ?? left, left, ahead ? back : front), between(flight?.right ?? right, right, ahead ? front : back));
    if (t < 1) return moved();
    if (flight) glass.animate({ scale: ["1.1 0.86", "0.97 1.05", "1"] }, { duration: 240, easing: "ease-out" });
    flight = null;
  };
  const send = (link: HTMLElement, wait: number) => {
    if (sent?.link !== link && !still) {
      const middle = link.offsetLeft + link.offsetWidth / 2;
      const { offsetLeft: left, offsetWidth: width } = glass;
      flight = { ...("on" in glass.dataset ? { left, right: left + width } : { left: middle, right: middle }), at: performance.now() };
    }
    sent = { link, until: performance.now() + wait };
    moved();
  };

  // Where the page is, and then, once everything else has looked too, where the
  // lens is.
  const read = () => {
    const high = innerHeight;
    const end = document.documentElement.scrollHeight - high - scrollY <= 2;
    const passed = parts.map(({ page }) => passage(page));
    const turns = passed.reduce((sum, part) => sum + part, 0);
    const at = end ? parts.length - 1 : parts.findLastIndex(({ page }) => page.getBoundingClientRect().top < high * EYES);
    const here = parts[at];
    const { top = 0, bottom = 0 } = here?.page.getBoundingClientRect() ?? {};
    const part = clamp((high * EYES - top) / (bottom - top - high * (1 - EYES))).toFixed(3);
    return () => {
      place(turns);
      if (here?.link !== on) {
        on?.removeAttribute("aria-current");
        here?.link.setAttribute("aria-current", "true");
        on = here?.link;
      }
      if (part !== shown) glass.style.setProperty("--read", (shown = part));
    };
  };
  const place = (turns: number) => {
    if (pull?.held) return;
    if (sent && !flight && (parts[turns - 1]?.link === sent.link || performance.now() > sent.until)) sent = null;
    if (sent) return fly(sent.link);
    if (!turns) return lay(glass.offsetLeft, glass.offsetLeft + glass.offsetWidth, 0);
    const place = Math.max(0, turns - 1);
    const [from, to] = [parts[Math.floor(place)]!.link, parts[Math.min(parts.length - 1, Math.floor(place) + 1)]!.link];
    const t = still ? Math.round(place % 1) : place % 1;
    lay(
      between(from.offsetLeft, to.offsetLeft, t ** 2),
      between(from.offsetLeft + from.offsetWidth, to.offsetLeft + to.offsetWidth, 1 - (1 - t) ** 2),
      still ? 1 : clamp(turns * 2)
    );
  };
  const draw = () => read()();
  const moved = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  };

  const under = (x: number) =>
    parts.reduce((near, part) => {
      const far = ({ link }: Part) => Math.abs(link.getBoundingClientRect().left + link.offsetWidth / 2 - x);
      return far(part) < far(near) ? part : near;
    });
  const down = ({ clientX, pointerId, button, target }: PointerEvent) => {
    pulled = false;
    if (button) return;
    pull = { from: clientX, id: pointerId, held: false };
    const link = (target as Element).closest("a");
    if (link) send(link, FLIGHT);
  };
  const drag = ({ clientX, pointerId, buttons }: PointerEvent) => {
    if (pull?.id !== pointerId) return;
    // It was let go outside the bar, which did not hear of it.
    if (!buttons) {
      pull = null;
      return moved();
    }
    if (!pull.held && Math.abs(clientX - pull.from) < HELD) return;
    if (!pull.held) bar.setPointerCapture(pointerId);
    pull.held = true;
    sent = flight = null;
    const { offsetWidth } = under(clientX).link;
    const [first, last] = [parts[0]!.link, parts.at(-1)!.link];
    const left = clientX - bar.getBoundingClientRect().left - offsetWidth / 2;
    const kept = Math.min(last.offsetLeft + last.offsetWidth - offsetWidth, Math.max(first.offsetLeft, left));
    lay(kept, kept + offsetWidth);
    glass.toggleAttribute("data-held", true);
  };
  const release = ({ clientX, type }: PointerEvent) => {
    pulled = Boolean(pull?.held);
    pull = null;
    glass.removeAttribute("data-held");
    setTimeout(() => (pulled = false)); // there may be no click to swallow
    if (!pulled) return void setTimeout(moved, FLIGHT + 20); // and back, where nothing was pressed after all
    if (type === "pointerup") {
      const { link } = under(clientX);
      send(link, WAITS);
      // After the browser's own click, which is where the pull began or ended.
      setTimeout(() => link.click());
    }
    moved();
  };
  const press = ({ target, defaultPrevented, ctrlKey, metaKey, shiftKey, altKey }: MouseEvent) => {
    const link = (target as Element).closest("a");
    if (link && !defaultPrevented && !ctrlKey && !metaKey && !shiftKey && !altKey) send(link, WAITS);
  };
  // A page brought back is not on its way any more.
  const back = () => {
    sent = flight = null;
    moved();
  };
  const swallow = (event: MouseEvent) => {
    if (!event.isTrusted || !pulled) return;
    event.preventDefault();
    event.stopPropagation();
    pulled = false;
  };
  const keep = (event: Event) => event.preventDefault(); // a link is not dragged out of the page

  const stop = whenMoved(read);
  const fitted = new ResizeObserver(moved);
  fitted.observe(bar);
  bar.addEventListener("folds", draw);
  bar.addEventListener("pointerdown", down);
  bar.addEventListener("pointermove", drag);
  bar.addEventListener("pointerup", release);
  bar.addEventListener("pointercancel", release);
  bar.addEventListener("click", swallow, true);
  bar.addEventListener("click", press);
  addEventListener("pageshow", back);
  bar.addEventListener("dragstart", keep);
  return () => {
    stop();
    cancelAnimationFrame(frame);
    fitted.disconnect();
    bar.removeEventListener("folds", draw);
    bar.removeEventListener("pointerdown", down);
    bar.removeEventListener("pointermove", drag);
    bar.removeEventListener("pointerup", release);
    bar.removeEventListener("pointercancel", release);
    bar.removeEventListener("click", swallow, true);
    bar.removeEventListener("click", press);
    removeEventListener("pageshow", back);
    bar.removeEventListener("dragstart", keep);
  };
}
