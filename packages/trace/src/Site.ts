/** What happens at each kind of site, and how many words of data its event carries in the log. */
export const kinds = {
  /** Function entry. */
  e: { role: 'Enter', words: 0 },
  /** A source region other than the function's first. */
  r: { role: 'Region', words: 0 },
  /** Return without a value, or with a struct. */
  x: { role: 'Exit', words: 0 },
  /** Return of an integer, a 64-bit integer, a double, a boolean or a pointer. */
  X: { role: 'Exit', words: 1 },
  Y: { role: 'Exit', words: 2 },
  Z: { role: 'Exit', words: 2 },
  B: { role: 'Exit', words: 1 },
  P: { role: 'Exit', words: 1 },
  /** Assignment of an integer, a 64-bit integer, a double, a boolean or a pointer. */
  i: { role: 'Value', words: 1 },
  u: { role: 'Value', words: 1 },
  I: { role: 'Value', words: 2 },
  U: { role: 'Value', words: 2 },
  d: { role: 'Value', words: 2 },
  b: { role: 'Value', words: 1 },
  p: { role: 'Value', words: 1 },
  /** Comparison of two integers, 64-bit integers or doubles. */
  c: { role: 'Comparison', words: 2 },
  C: { role: 'Comparison', words: 4 },
  D: { role: 'Comparison', words: 4 },
} as const;

export type KindCode = keyof typeof kinds;

export type Role = (typeof kinds)[KindCode]['role'];
