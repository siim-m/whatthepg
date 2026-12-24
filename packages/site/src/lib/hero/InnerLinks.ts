import { holdAt, holdAtTop } from '#lib/playground/HoldAtTop.ts';

interface Place {
  readonly element: Element;
  readonly height: number;
}

const placeOf = (element: Element): Place => ({
  element,
  height: element.getBoundingClientRect().top,
});

const placeOnScreen = (): Place | undefined => {
  const element = document.elementFromPoint(innerWidth / 2, innerHeight / 3);

  return element === null ? undefined : placeOf(element);
};

/** A chapter, and how far it was from the top of the screen. */
export interface PlaceInChapter {
  readonly id: string;
  readonly height: number;
}

/** Where the reader is, in a form that outlives the page. */
export const placeInChapter = (): PlaceInChapter | undefined => {
  const chapter = placeOnScreen()?.element.closest('section[id]');

  return chapter instanceof Element
    ? { id: chapter.id, height: placeOf(chapter).height }
    : undefined;
};

export const returnTo = (place: PlaceInChapter | undefined): void => {
  const chapter = place === undefined ? null : document.getElementById(place.id);

  if (place !== undefined && chapter !== null) holdAt(chapter, place.height);
};

const goToHash = (): void => {
  const target = document.getElementById(location.hash.slice(1));

  if (target === null) return;

  if (target instanceof HTMLDetailsElement) target.open = true;

  holdAtTop(target);
  target.querySelector<HTMLElement>(':scope > summary')?.focus({ preventScroll: true });
};

const isNewVisit = (): boolean => {
  const [visit] = performance.getEntriesByType('navigation');

  return visit instanceof PerformanceNavigationTiming && visit.type === 'navigate';
};

/** Holds the page at what a link within it leads to, and puts the link back where it was when the reader returns. */
export const followInnerLinks = (): (() => void) => {
  const listening = new AbortController();
  const { signal } = listening;
  const places = new Map<string, Place | undefined>();
  let hash = location.hash;
  let isReturn = false;

  addEventListener(
    'click',
    ({ target, ctrlKey, metaKey, shiftKey }) => {
      const link = target instanceof Element ? target.closest('a') : null;

      if (ctrlKey || metaKey || shiftKey || link?.getAttribute('href')?.startsWith('#') !== true)
        return;

      hash = location.hash;
      places.set(hash, placeOf(link));

      // WARNING: a link to where the address already points doesn't change it, so no `hashchange` follows.
      if (link.hash === hash) goToHash();
    },
    { signal }
  );

  // WARNING: the router scrolls on this event, so the place has to be taken before that.
  addEventListener(
    'popstate',
    ({ state }) => {
      isReturn = state !== null;

      if (isReturn) places.set(hash, placeOnScreen());
    },
    { capture: true, signal }
  );

  addEventListener(
    'hashchange',
    () => {
      hash = location.hash;

      const place = isReturn ? places.get(hash) : undefined;

      if (place?.element.isConnected === true) holdAt(place.element, place.height);
      else if (!isReturn) goToHash();
    },
    { signal }
  );

  // WARNING: the browser gives a reader who reloads or comes back from elsewhere their old place on the page.
  if (isNewVisit()) goToHash();

  return () => listening.abort();
};
