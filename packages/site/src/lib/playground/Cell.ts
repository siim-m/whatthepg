/** A value as it fits in a table: its start, and how long it is if that isn’t all of it. */
export interface Cell {
  readonly text: string;
  /** Such as `20,000 characters`. */
  readonly length: string | undefined;
}

const mostShown = 500;

/** SYNC: Wire.ts in packages/trace ends a value that it cut with this. */
const cut = '…';

const lengths = new Intl.NumberFormat('en-US');

export const cellOf = (value: string): Cell => {
  if (value.length <= mostShown) return { text: value, length: undefined };

  const characters = Array.from(value);

  // WARNING: a value that was cut on its way here no longer tells its length, only that it is more than this.
  const length = value.endsWith(cut)
    ? `more than ${lengths.format(characters.length - 1)}`
    : lengths.format(characters.length);

  return { text: characters.slice(0, mostShown).join(''), length: `${length} characters` };
};
