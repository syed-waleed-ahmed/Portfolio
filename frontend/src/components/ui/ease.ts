// The arithmetic of what moves here, in every drawing and scene the same.

// Kept from 0 to 1.
export const clamp = (t: number) => Math.min(1, Math.max(0, t));

// How far something is on its way between two moments, from 0 to 1.
export const part = (now: number, from: number, to: number) => clamp((now - from) / (to - from));

// The same way from 0 to 1, but slow as it begins and slow as it ends.
export const smooth = (t: number) => t * t * (3 - 2 * t);
