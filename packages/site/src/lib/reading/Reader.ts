/** Events that only a reader brings about. */
export const signsOfReader = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** Gives a signal that aborts as soon as the reader does something on the page. */
export const watchReader = (): AbortSignal => {
  const acting = new AbortController();

  for (const sign of signsOfReader) {
    addEventListener(sign, () => acting.abort(), { passive: true, signal: acting.signal });
  }

  return acting.signal;
};
