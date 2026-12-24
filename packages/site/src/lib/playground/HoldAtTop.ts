const longEnough = 10_000;

const settling = 500;

const signsOfReader = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate'] as const;

let letGoOfLast = (): void => undefined;

/** Puts an element at a height on the screen, and back there while the page above it still grows, until the reader does something. */
export const holdAt = (element: Element, height: number): (() => void) => {
  letGoOfLast();

  const top = (): number => element.getBoundingClientRect().top;
  const pageHeight = (): number => document.body.offsetHeight;
  let placed = { top: height, pageHeight: 0 };

  // WARNING: Firefox counts `scrollBy` from where a smooth scroll is going, and the router may have started one.
  const place = (): void => {
    scrollTo({ top: scrollY + top() - height, behavior: 'instant' });
    placed = { top: top(), pageHeight: pageHeight() };
  };

  const listening = new AbortController();
  const observer = new ResizeObserver(place);
  const wait = setTimeout(() => letGo(), longEnough);

  const letGo = (): void => {
    clearTimeout(wait);
    observer.disconnect();
    listening.abort();
  };

  const start = performance.now();

  // WARNING: at first this can be the rest of a scroll from before the jump. Later it is a reader dragging the scrollbar, which gives no other sign.
  const answerScroll = (): void => {
    if (pageHeight() !== placed.pageHeight || Math.abs(top() - placed.top) <= 1) return;

    if (performance.now() - start < settling) place();
    else letGo();
  };

  for (const type of signsOfReader) {
    addEventListener(type, letGo, { passive: true, signal: listening.signal });
  }

  addEventListener('scroll', answerScroll, { passive: true, signal: listening.signal });
  place();
  observer.observe(document.body);
  letGoOfLast = letGo;

  return letGo;
};

/** Does the same at the top of the screen, or as far below it as the element's `scroll-margin-top` says. */
export const holdAtTop = (element: Element): (() => void) =>
  holdAt(element, Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0);
