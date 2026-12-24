import type * as Atlas from './Atlas.ts';

/** Reads how often each region of one function ran; region 0 is the call itself. */
export type RegionHits = (region: number) => number;

/** Adds up a count: `n` adds region `n`, `~n` subtracts it. */
export const evaluate = (count: ReadonlyArray<number>, hits: RegionHits): number => {
  let total = 0;

  for (const term of count) total += term >= 0 ? hits(term) : -hits(~term);

  return Math.max(total, 0);
};

export interface BranchOutcome {
  readonly startLine: number;
  readonly startColumn: number;
  readonly endLine: number;
  readonly endColumn: number;
  readonly whenTrue: number;
  readonly whenFalse: number;
}

export const branches = (
  detail: Atlas.FunctionDetail,
  hits: RegionHits
): ReadonlyArray<BranchOutcome> =>
  detail.branches.map(([startLine, startColumn, endLine, endColumn, whenTrue, whenFalse]) => ({
    startLine,
    startColumn,
    endLine,
    endColumn,
    whenTrue: evaluate(whenTrue, hits),
    whenFalse: evaluate(whenFalse, hits),
  }));

/** For each line with code, the count of the first piece to start on it, or else of what surrounds it. */
export const lineCounts = (
  detail: Atlas.FunctionDetail,
  range: { readonly from: number; readonly to: number } = { from: detail.line, to: detail.end }
): ReadonlyMap<number, ReadonlyArray<number>> => {
  const starting = new Map<number, ReadonlyArray<number>>();
  const around = new Map<number, ReadonlyArray<number>>();
  const skipped = new Set<number>();
  const [from, to] = [Math.max(range.from, detail.line), Math.min(range.to, detail.end)];

  for (const [kind, startLine, startColumn, endLine, endColumn, count] of detail.regions) {
    // WARNING: a macro that holds statements leaves behind regions of no width, with the count of its inside.
    if (startLine === endLine && startColumn === endColumn) continue;

    if (kind === 'Code' && !starting.has(startLine)) starting.set(startLine, count);

    // WARNING: a gap ends where the next code begins, and so does a region that ends in a line's first column.
    const lastLine = kind === 'Gap' || endColumn === 1 ? endLine - 1 : endLine;

    for (let line = Math.max(from, startLine + 1); line <= Math.min(to, lastLine); line += 1) {
      if (kind !== 'Skipped') around.set(line, count);
      else if (line < endLine) skipped.add(line);
    }
  }

  const lines = new Map<number, ReadonlyArray<number>>();

  for (let line = from; line <= to; line += 1) {
    const count = starting.get(line) ?? around.get(line);

    if (count !== undefined && !skipped.has(line)) lines.set(line, count);
  }

  return lines;
};

/** How often each line that holds code ran, by line number. */
export const lineHits = (
  detail: Atlas.FunctionDetail,
  hits: RegionHits,
  range?: { readonly from: number; readonly to: number }
): ReadonlyMap<number, number> =>
  new Map([...lineCounts(detail, range)].map(([line, count]) => [line, evaluate(count, hits)]));
