const longEnough = 10_000;

const signsOfReader = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** Puts an element at the top of the screen, and back there while the page above it still grows, until the reader does something. */
export const holdAtTop = (element: HTMLElement): (() => void) => {
  const listening = new AbortController();
  const observer = new ResizeObserver(() => element.scrollIntoView({ behavior: 'instant' }));
  const wait = setTimeout(() => letGo(), longEnough);

  const letGo = (): void => {
    clearTimeout(wait);
    observer.disconnect();
    listening.abort();
  };

  for (const type of signsOfReader) {
    addEventListener(type, letGo, { passive: true, signal: listening.signal });
  }

  element.scrollIntoView({ behavior: 'instant' });
  observer.observe(document.body);

  return letGo;
};
