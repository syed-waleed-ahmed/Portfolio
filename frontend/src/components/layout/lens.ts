import { passage } from "@/components/layout/turn.ts";

// The lens in the dock lies on the section being read. It goes from one name to
// the next exactly as the page goes from one section to the next (turn.ts), its
// front first, like a drop, and a line in it shows how much of the section has
// been read. It can also be taken by hand: drawn along the bar and let go, it
// leads to the section it was let go on.

const EYES = 0.55; // how far down the window a reader is taken to look
const HELD = 6; // pixels a press moves before it is a pull

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const between = (a: number, b: number, t: number) => a + (b - a) * t;

interface Part {
  link: HTMLAnchorElement;
  page: HTMLElement;
}

export function follow(bar: HTMLElement, glass: HTMLElement, kind: string) {
  const onHome = kind === "home";
  // On a case study the page is all one part, of the work.
  const parts: Part[] = [...bar.querySelectorAll("a")].flatMap((link) => {
    const { hash } = new URL(link.href);
    const page = document.getElementById(onHome ? hash.slice(1) : kind === "case-study" && hash === "#work" ? "main" : "");
    return page ? [{ link, page }] : [];
  });
  if (!parts.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frame = 0;
  let on: HTMLAnchorElement | undefined;
  let pull: { from: number; id: number; held: boolean } | null = null;
  let pulled = false; // and the click that ends the pull is still to come
  let sent: { part: Part; until: number } | null = null; // let go here, the page still on its way

  const lay = (left: number, right: number, shown = 1) => {
    glass.style.left = `${left}px`;
    glass.style.width = `${right - left}px`;
    glass.style.opacity = `${shown}`;
    glass.toggleAttribute("data-on", shown > 0);
  };
  const onLink = ({ offsetLeft, offsetWidth }: HTMLElement) => lay(offsetLeft, offsetLeft + offsetWidth);

  const read = () => {
    frame = 0;
    const high = innerHeight;
    const end = document.documentElement.scrollHeight - high - scrollY <= 2;
    const passed = parts.map(({ page }) => (onHome ? passage(page) : 1));
    const turns = passed.reduce((sum, part) => sum + part, 0);
    const at = end ? parts.length - 1 : parts.findLastIndex(({ page }) => page.getBoundingClientRect().top < high * EYES);
    const here = parts[at];
    if (here?.link !== on) {
      on?.removeAttribute("aria-current");
      here?.link.setAttribute("aria-current", "true");
      on = here?.link;
    }
    if (here) {
      const { top, bottom } = here.page.getBoundingClientRect();
      glass.style.setProperty("--read", clamp((high * EYES - top) / (bottom - top - high * (1 - EYES))).toFixed(3));
    }
    if (pull?.held) return;
    if (sent && (passage(sent.part.page) === 1 || performance.now() > sent.until)) sent = null;
    if (sent) return onLink(sent.part.link);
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
  const moved = () => {
    frame ||= requestAnimationFrame(read);
  };

  const under = (x: number) =>
    parts.reduce((near, part) => {
      const far = ({ link }: Part) => Math.abs(link.getBoundingClientRect().left + link.offsetWidth / 2 - x);
      return far(part) < far(near) ? part : near;
    });
  const down = ({ clientX, pointerId, button }: PointerEvent) => {
    pulled = false;
    if (!button) pull = { from: clientX, id: pointerId, held: false };
  };
  const drag = ({ clientX, pointerId }: PointerEvent) => {
    if (pull?.id !== pointerId) return;
    if (!pull.held && Math.abs(clientX - pull.from) < HELD) return;
    if (!pull.held) bar.setPointerCapture(pointerId);
    pull.held = true;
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
    if (!pulled) return;
    if (type === "pointerup") {
      const part = under(clientX);
      sent = { part, until: performance.now() + 2500 };
      // After the browser's own click, which is where the pull began or ended.
      setTimeout(() => part.link.click());
    }
    moved();
  };
  const swallow = (event: MouseEvent) => {
    if (!event.isTrusted || !pulled) return;
    event.preventDefault();
    event.stopPropagation();
    pulled = false;
  };
  const keep = (event: Event) => event.preventDefault(); // a link is not dragged out of the page

  read();
  const fitted = new ResizeObserver(moved);
  fitted.observe(bar);
  fitted.observe(document.body);
  addEventListener("scroll", moved, { passive: true });
  if (onHome) {
    bar.addEventListener("pointerdown", down);
    bar.addEventListener("pointermove", drag);
    bar.addEventListener("pointerup", release);
    bar.addEventListener("pointercancel", release);
    bar.addEventListener("click", swallow, true);
    bar.addEventListener("dragstart", keep);
  }
  return () => {
    cancelAnimationFrame(frame);
    fitted.disconnect();
    removeEventListener("scroll", moved);
    bar.removeEventListener("pointerdown", down);
    bar.removeEventListener("pointermove", drag);
    bar.removeEventListener("pointerup", release);
    bar.removeEventListener("pointercancel", release);
    bar.removeEventListener("click", swallow, true);
    bar.removeEventListener("dragstart", keep);
  };
}
