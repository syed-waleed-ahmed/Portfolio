// The opening film (Opening.tsx) hands the page over: what comes after it waits
// until the film opens onto the page, and is told whether it got that far or was
// cut short.
let reach!: (whole: boolean) => void;
const reached = new Promise<boolean>((resolve) => (reach = resolve));
export const leaving = { reach, reached };

// Seconds the caret takes to open.
export const OPENS = 0.9;

// A page without the film has nothing to wait for.
export const afterOpening = () => (document.querySelector(".opening") ? leaving.reached : Promise.resolve(false));
