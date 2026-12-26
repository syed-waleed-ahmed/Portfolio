// The opening film (Opening.tsx) hands the page over: what comes after it waits
// until it leaves the screen for the portrait, and is told whether it got that
// far or was cut short.
let reach!: (whole: boolean) => void;
const reached = new Promise<boolean>((resolve) => (reach = resolve));
export const leaving = { reach, reached };

// Seconds from the middle of the screen to the portrait.
export const FLIGHT = 0.7;

// A page without the film has nothing to wait for.
export const afterOpening = () => (document.querySelector(".opening") ? leaving.reached : Promise.resolve(false));
