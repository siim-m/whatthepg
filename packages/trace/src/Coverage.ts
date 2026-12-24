import type * as Atlas from './Atlas.ts';

/** Reads how often each region of one function ran; region 0 is the call itself. */
export type RegionHits = (region: number) => number;

/** Adds up a count: `n` adds region `n`, `~n` subtracts it. */
export const evaluate = (count: ReadonlyArray<number>, hits: RegionHits): number => {
  let total = 0;

  for (const term of count) total += term >= 0 ? hits(term) : -hits(~term);

  return Math.max(total, 0);
};

export interface Span {
  readonly startLine: number;
  readonly startColumn: number;
  readonly endLine: number;
  readonly endColumn: number;
  readonly hits: number;
}

export interface BranchOutcome {
  readonly startLine: number;
  readonly startColumn: number;
  readonly endLine: number;
  readonly endColumn: number;
  readonly whenTrue: number;
  readonly whenFalse: number;
  readonly isInMacro: boolean;
}

/** The function's source spans, outermost first, so that a later span overrides an earlier one. */
export const spans = (detail: Atlas.FunctionDetail, hits: RegionHits): ReadonlyArray<Span> =>
  detail.regions.flatMap(([kind, startLine, startColumn, endLine, endColumn, count]) =>
    kind === 'Code'
      ? [{ startLine, startColumn, endLine, endColumn, hits: evaluate(count, hits) }]
      : []
  );

export const branches = (
  detail: Atlas.FunctionDetail,
  hits: RegionHits
): ReadonlyArray<BranchOutcome> =>
  detail.branches.map(
    ([startLine, startColumn, endLine, endColumn, whenTrue, whenFalse, isInMacro]) => ({
      startLine,
      startColumn,
      endLine,
      endColumn,
      whenTrue: evaluate(whenTrue, hits),
      whenFalse: evaluate(whenFalse, hits),
      isInMacro,
    })
  );

/** How often each line that holds code ran, by line number, counted the way llvm-cov does. */
export const lineHits = (
  detail: Atlas.FunctionDetail,
  hits: RegionHits
): ReadonlyMap<number, number> => {
  const lines = new Map<number, number>();
  const regions = detail.regions;

  for (let line = detail.line; line <= detail.end; line += 1) {
    let wrapped: number | undefined;
    let highest: number | undefined;
    let isSkipped = false;

    for (const [kind, startLine, , endLine, endColumn, count] of regions) {
      if (startLine < line && (endLine > line || (endLine === line && endColumn > 1))) {
        if (kind === 'Skipped') isSkipped = endLine > line || isSkipped;
        else wrapped = evaluate(count, hits);
      }

      if (startLine === line && kind === 'Code') {
        const value = evaluate(count, hits);

        highest = highest === undefined ? value : Math.max(highest, value);
      }
    }

    if (isSkipped) continue;

    const value = highest === undefined ? wrapped : Math.max(highest, wrapped ?? 0);

    if (value !== undefined) lines.set(line, value);
  }

  return lines;
};
