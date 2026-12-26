// Everything that follows the scroll goes by one clock, at most once a frame,
// whenever the page has moved or changed its size. First all of it looks where
// things are, then all of it draws: a look after somebody else has drawn makes
// the browser lay the page out once more, for each of them in every frame. So
// `look` changes nothing itself, and returns what is to be drawn, if anything is.
type Look = () => (() => void) | void;

// Pixels from the foot of the page that count as its end.
export const END = 40;

const looks = new Set<Look>();
let frame = 0;
let stop: (() => void) | undefined;

// When something above the window changes its size, a browser scrolls the page by
// as much, and what is being read stays where it is. Safari and Firefox take what
// moves with the scroll for that, and push the page about under the visitor. So
// they may as the page opens and when the window is turned, until it is scrolled.
function holdStill() {
  const { style } = document.documentElement;
  const still = () => (style.overflowAnchor = "none");
  const free = () => (style.overflowAnchor = "");
  addEventListener("scroll", still, { passive: true });
  addEventListener("resize", free);
  return () => {
    removeEventListener("scroll", still);
    removeEventListener("resize", free);
    free();
  };
}

function begin() {
  const letGo = holdStill();
  const wake = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      const draws = [...looks].map((look) => look());
      for (const draw of draws) draw?.();
    });
  };
  const resized = new ResizeObserver(wake);
  resized.observe(document.body);
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", wake);
  return () => {
    letGo();
    cancelAnimationFrame(frame);
    frame = 0;
    resized.disconnect();
    removeEventListener("scroll", wake);
    removeEventListener("resize", wake);
  };
}

export function whenMoved(look: Look) {
  stop ??= begin();
  looks.add(look);
  look()?.();
  return () => {
    looks.delete(look);
    if (looks.size) return;
    stop?.();
    stop = undefined;
  };
}
