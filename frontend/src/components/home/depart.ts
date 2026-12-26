// A message that has been sent is seen to go: its letters leave the box one by
// one, in an arc, and fly into the envelope beside the form, or up and away
// where that is not on the screen. The box itself is already empty, and nothing
// waits for this.

const MOST = 140; // letters that fly, of those that can be seen
const COPIED = 2000; // letters of a long message that are looked at
const FLIGHT = 900; // milliseconds for one
const SPREAD = 700; // between the first and the last

// Where every letter stands: a copy of the box, as a paragraph.
function lettersOf(field: HTMLTextAreaElement) {
  const box = field.getBoundingClientRect();
  const style = getComputedStyle(field);
  const copy = document.createElement("div");
  copy.className = "depart";
  copy.ariaHidden = "true";
  for (const name of ["font", "letter-spacing", "line-height", "padding", "border-width", "color"]) copy.style.setProperty(name, style.getPropertyValue(name));
  Object.assign(copy.style, { left: `${box.left}px`, top: `${box.top - field.scrollTop}px`, width: `${box.width}px` });
  copy.append(
    ...[...field.value].slice(0, COPIED).map((letter) => {
      if (/\s/.test(letter)) return letter;
      const span = document.createElement("span");
      span.textContent = letter;
      return span;
    })
  );
  document.body.append(copy);
  const seen = ([...copy.children] as HTMLElement[]).filter((letter) => {
    const { top, bottom } = letter.getBoundingClientRect();
    return top > box.top && bottom < box.bottom;
  });
  const letters = seen.slice(0, MOST);
  for (const letter of letters) letter.style.visibility = "visible";
  return { copy, letters };
}

export function depart(field: HTMLTextAreaElement) {
  const envelope = document.querySelector<SVGElement>(".way__icon")!;
  const door = envelope.getBoundingClientRect();
  const { copy, letters } = lettersOf(field);
  const near = door.top > 0 && door.bottom < innerHeight;
  const [x, y] = near ? [door.left + door.width / 2, door.top + door.height / 2] : [innerWidth / 2, -40];
  const places = letters.map((letter) => letter.getBoundingClientRect());

  const flights = letters.map((letter, i) => {
    const from = places[i]!;
    const [across, up] = [x - from.left - from.width / 2, y - from.top - from.height / 2];
    const high = -Math.min(160, 60 + Math.abs(across) * 0.2) - (i % 5) * 12;
    return letter.animate(
      [
        { transform: "none", opacity: 1, easing: "cubic-bezier(0.3, 0, 0.7, 0.6)" },
        {
          transform: `translate(${across * 0.45}px, ${up * 0.4 + high}px) rotate(${((i % 7) - 3) * 14}deg)`,
          opacity: 1,
          easing: "cubic-bezier(0.3, 0.3, 0.8, 1)",
        },
        { transform: `translate(${across}px, ${up}px) scale(0.3)`, opacity: near ? 0.9 : 0 },
      ],
      { duration: FLIGHT, delay: (i / Math.max(1, letters.length - 1)) * SPREAD, fill: "both" }
    ).finished;
  });
  if (near) envelope.animate({ scale: [1, 1.5, 1] }, { duration: 220, delay: FLIGHT - 80, iterations: 3, easing: "ease-out" });
  void Promise.allSettled(flights).then(() => copy.remove());
}
