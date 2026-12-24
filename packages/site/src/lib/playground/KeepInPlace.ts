import { tick } from 'svelte';

/** Keeps an element where it is on the screen through a change that makes what is above it taller or shorter. */
export const keepInPlace = async (element: Element, change: () => void): Promise<void> => {
  const before = element.getBoundingClientRect().top;

  change();
  await tick();

  const moved = element.getBoundingClientRect().top - before;

  if (moved !== 0) scrollBy({ top: moved, behavior: 'instant' });
};
