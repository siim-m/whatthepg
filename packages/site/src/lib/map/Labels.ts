/** A name to set above its area, on the lowest of the lines where it has room. */
export interface Label {
  readonly text: string;
  /** Where the area starts, and a stem comes down from a name on a higher line. */
  readonly x: number;
  /** Where the text starts, which is further left when it would run off the page. */
  readonly textX: number;
  readonly width: number;
  /** Counted upwards from 0, right above the area. */
  readonly lane: number;
}

const isBetween = (value: number, from: number, to: number): boolean => value > from && value < to;

const isInTheWay = (label: Omit<Label, 'lane'>, lane: number, other: Label): boolean => {
  const [from, to] = [label.textX, label.textX + label.width];
  const [otherFrom, otherTo] = [other.textX, other.textX + other.width];

  if (other.lane === lane) return otherFrom < to && from < otherTo;

  return other.lane > lane ? isBetween(other.x, from, to) : isBetween(label.x, otherFrom, otherTo);
};

/** Sets names above areas that are given from left to right, so that none covers another or its stem. */
export const place = (
  areas: ReadonlyArray<{ readonly name: string; readonly x: number }>,
  widthOf: (name: string) => number,
  rightEdge: number
): ReadonlyArray<Label> => {
  const placed: Array<Label> = [];

  for (const { name, x } of areas.toReversed()) {
    const width = widthOf(name);
    const label = { text: name, x, textX: Math.max(0, Math.min(x, rightEdge - width)), width };
    let lane = 0;

    while (lane <= placed.length && placed.some((other) => isInTheWay(label, lane, other))) {
      lane += 1;
    }

    placed.push({ ...label, lane });
  }

  return placed.toReversed();
};

export const lanesOf = (labels: ReadonlyArray<Label>): number =>
  1 + Math.max(...labels.map(({ lane }) => lane));
