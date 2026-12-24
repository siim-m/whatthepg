const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const compactFormat = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  compactDisplay: 'long',
  maximumSignificantDigits: 2,
});

const longWait = 1000;

const shortWait = 10;

export const count = (value: number): string => whole.format(value);

/** Rounds large counts to what a reader takes in: `4.6 million`. */
export const roughly = (value: number): string => compactFormat.format(value);

export const duration = (milliseconds: number): string => {
  if (milliseconds >= longWait) return `${(milliseconds / longWait).toFixed(1)} s`;

  return milliseconds >= shortWait
    ? `${Math.round(milliseconds)} ms`
    : `${milliseconds.toFixed(1)} ms`;
};

export const plural = (value: number, one: string, many: string): string =>
  `${count(value)} ${value === 1 ? one : many}`;
