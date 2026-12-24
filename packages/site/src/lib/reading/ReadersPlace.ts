import { tick } from 'svelte';

const moveBy = (distance: number): void => {
  if (Math.abs(distance) >= 1) scrollBy({ top: distance, behavior: 'instant' });
};

/** Changes the height of something, and keeps the text below it where it was if that is what the reader looks at. */
export const keepBelowInPlace = (element: Element, change: () => void): void => {
  const { top, bottom } = element.getBoundingClientRect();

  change();

  // WARNING: a browser may have put it right already, or put it wrong, so what counts is where it is now.
  if (top < 0 && bottom < innerHeight) moveBy(element.getBoundingClientRect().bottom - bottom);
};

/** Does so from now on whenever the element's height changes above the screen, in browsers that don't do that themselves. */
export const watchHeight = (element: Element): (() => void) => {
  if (CSS.supports('overflow-anchor', 'auto')) return () => undefined;

  let height = element.getBoundingClientRect().height;

  const observer = new ResizeObserver(() => {
    const now = element.getBoundingClientRect();
    const grown = now.height - height;

    height = now.height;

    if (now.bottom - grown <= 0) moveBy(grown);
  });

  observer.observe(element);

  return () => observer.disconnect();
};

/** Keeps an element where it is on the screen through a change that makes what is above it taller or shorter. */
export const keepInPlace = async (element: Element, change: () => void): Promise<void> => {
  const before = element.getBoundingClientRect().top;

  change();
  await tick();
  moveBy(element.getBoundingClientRect().top - before);
};
