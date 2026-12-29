const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const compactFormat = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  compactDisplay: 'long',
  maximumSignificantDigits: 2,
});

const longWait = 1000;

const shortWait = 10;

const noBreak = '\u00A0';

export const count = (value: number): string => whole.format(value);

/** Rounds large counts to what a reader takes in: `4.6 million`. */
export const roughly = (value: number): string =>
  compactFormat.format(value).replaceAll(' ', noBreak);

/** Rounds a time to what a reader takes in: `0.52 ms`, `1.7 ms`, `72 ms`, `2.4 s`. */
export const duration = (milliseconds: number): string => {
  // WARNING: some browsers' clocks only count whole milliseconds, by which a short query takes none.
  if (milliseconds === 0) return `under 1${noBreak}ms`;

  if (milliseconds >= longWait) return `${(milliseconds / longWait).toFixed(1)}${noBreak}s`;

  if (milliseconds >= shortWait) return `${Math.round(milliseconds)}${noBreak}ms`;

  const digits =
    milliseconds >= 1 ? milliseconds.toFixed(1) : String(Number(milliseconds.toPrecision(2)));

  return `${digits}${noBreak}ms`;
};

export const plural = (value: number, one: string, many: string): string =>
  `${count(value)} ${value === 1 ? one : many}`;
