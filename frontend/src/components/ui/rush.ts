// The lines of code behind the page (layout/flow.ts) come into the portrait at
// full speed, from both sides, and are the picture (home/tokenPortrait.ts). The
// portrait keeps the time and both draw by it, so what leaves the one arrives in
// the other.

const HOLD = 0.1; // seconds the page writes before it is called away
const LATE = 0.8; // and at most until a line of it sets out
const COMES = 0.55; // seconds a line is on its way
export const REACH = 1.6; // widths of the portrait it comes from
export const THERE = HOLD + LATE + COMES;

// `at` is the time since it began, in seconds. `bare`: the portrait's place is
// empty until then, and the page writes there as well.
export const rush = { at: -1, bare: false };

// When a line is in its place, and how far it still is from it, from 1 to 0: it
// brakes only at the end.
export const COMING = `float arrives(float line) {
  return ${(HOLD + COMES).toFixed(2)} + ${LATE} * hash(vec3(line, 41.0, 0.0));
}

float far(float line, float seconds) {
  return pow(clamp((arrives(line) - seconds) / ${COMES}, 0.0, 1.0), 3.0);
}`;
