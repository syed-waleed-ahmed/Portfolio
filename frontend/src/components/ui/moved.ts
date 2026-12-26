// Everything that follows the scroll goes by one clock, at most once a frame,
// whenever the page has moved or changed its size. First all of it looks where
// things are, then all of it draws: a look after somebody else has drawn makes
// the browser lay the page out once more, for each of them in every frame. So
// `look` changes nothing itself, and returns what is to be drawn, if anything is.
// What moves the things that others look for goes `first`.
type Look = () => (() => void) | void;

// Pixels from the foot of the page that count as its end.
export const END = 40;

// Whether the page is on its way to a part it was sent to (layout/glide.ts). While
// it leaves out what is between: the pixels it still has to go, and how much of the
// way is done, from 0 to 1.
export const way = { on: false, far: null as number | null, part: 0 };

// The next frame in which nothing is lost if something takes its time: not while
// the page is on such a way.
export async function free() {
  do await new Promise(requestAnimationFrame);
  while (way.far !== null);
}

const firsts = new Set<Look>();
const looks = new Set<Look>();
let frame = 0;
let stop: (() => void) | undefined;

// When something above the window changes its size, a browser scrolls the page by
// as much, and what is being read stays where it is. Safari and Firefox take what
// moves with the scroll for that, and push the page about under the visitor. So
// they may as the page opens and when the window is turned, until it is scrolled.
// A phone's window also changes its height, as the browser's bars make way for a
// page on the move: that is no turn.
function holdStill() {
  let wide = innerWidth;
  const { style } = document.documentElement;
  const still = () => (style.overflowAnchor = "none");
  const free = () => (style.overflowAnchor = "");
  const turned = () => {
    if (innerWidth !== wide) free();
    wide = innerWidth;
  };
  addEventListener("scroll", still, { passive: true });
  addEventListener("resize", turned);
  return () => {
    removeEventListener("scroll", still);
    removeEventListener("resize", turned);
    free();
  };
}

function begin() {
  const letGo = holdStill();
  const wake = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      for (const some of [firsts, looks]) {
        const draws = [...some].map((look) => look());
        for (const draw of draws) draw?.();
      }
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

export function whenMoved(look: Look, first = false) {
  const those = first ? firsts : looks;
  stop ??= begin();
  those.add(look);
  look()?.();
  return () => {
    those.delete(look);
    if (firsts.size + looks.size) return;
    stop?.();
    stop = undefined;
  };
}
