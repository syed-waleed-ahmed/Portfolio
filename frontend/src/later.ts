// For what moves on a page and is no part of it: loaded once the page is up,
// started if the page is still there, and ended with it. Where it cannot be
// loaded the page does without. To be returned from an effect.
export function later(load: () => Promise<() => (() => void) | void>) {
  let left = false;
  let stop: (() => void) | void;
  load()
    .then((start) => {
      if (!left) stop = start();
    })
    .catch(() => {});
  return () => {
    left = true;
    stop?.();
  };
}

export const lessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A finger throws the page, and the browser scrolls it without waiting for a
// script: what a script moves with the scroll comes too late there, and shakes.
// So on a phone everything plays by itself, once the page has brought it.
export const byFinger = () => matchMedia("(pointer: coarse)").matches;
