import type * as Atlas from './Atlas.ts';
import * as Coverage from './Coverage.ts';
import type { Fork } from './Fork.ts';
import * as Site from './Site.ts';
import * as Trace from './Trace.ts';

/** A number, boolean or address that the recorder saw. */
export type Value =
  | { readonly _tag: 'Integer'; readonly value: number }
  | { readonly _tag: 'BigInteger'; readonly value: bigint }
  | { readonly _tag: 'Double'; readonly value: number }
  | { readonly _tag: 'Boolean'; readonly value: boolean }
  | { readonly _tag: 'Pointer'; readonly value: number };

const isKindCode = (code: string | undefined): code is Site.KindCode =>
  code !== undefined && code in Site.kinds;

/** Reads the value that the exit, assignment or comparison at `event` carries. */
export const valueAt = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  event: number,
  operand: 0 | 1 = 0
): Value | undefined => {
  const offset = trace.offsets[event] ?? 0;
  const site = trace.words[offset] ?? 0;
  const functionIndex = atlas.functionOfSite[site] ?? 0;

  const code =
    atlas.index.kinds[functionIndex]?.[site - (atlas.baseOfFunction[functionIndex] ?? 0)];

  if (site < atlas.index.firstSite || !isKindCode(code)) return undefined;

  const word = trace.words[offset + 1 + operand] ?? 0;

  switch (code) {
    case 'X':
    case 'i':
    case 'c':
      return { _tag: 'Integer', value: word | 0 };
    case 'u':
      return { _tag: 'Integer', value: word };
    case 'B':
    case 'b':
      return { _tag: 'Boolean', value: word !== 0 };
    case 'P':
    case 'p':
      return { _tag: 'Pointer', value: word };
    case 'Y':
    case 'I':
    case 'C':
      return {
        _tag: 'BigInteger',
        value: Trace.bigintAt(trace.words, offset + 1 + operand * 2, true),
      };
    case 'U':
      return { _tag: 'BigInteger', value: Trace.bigintAt(trace.words, offset + 1, false) };
    case 'Z':
    case 'd':
    case 'D':
      return { _tag: 'Double', value: Trace.doubleAt(trace.words, offset + 1 + operand * 2) };
    default:
      return undefined;
  }
};

/** The events a call made itself, leaving out those of the calls it made. */
export const ownEvents = function* (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  frame: number
): Generator<{ readonly event: number; readonly site: number }> {
  const end = trace.frames.end[frame] ?? 0;

  for (let event = trace.frames.start[frame] ?? 0; event <= end; event += 1) {
    if (trace.frameOf[event] !== frame) continue;

    const site = trace.words[trace.offsets[event] ?? 0] ?? 0;

    if (site >= atlas.index.firstSite) {
      yield { event, site: site - (atlas.baseOfFunction[atlas.functionOfSite[site] ?? 0] ?? 0) };
    }
  }
};

/** Region hits of a single call, as far as the log holds them. */
export const frameHits = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  frame: number
): Coverage.RegionHits => {
  const hits = new Map<number, number>();

  for (const { site } of ownEvents(atlas, trace, frame)) {
    hits.set(site, (hits.get(site) ?? 0) + 1);
  }

  return (region) => hits.get(region) ?? 0;
};

export interface Side {
  readonly whenTrue: number;
  readonly whenFalse: number;
  /** The last pair of numbers compared inside the condition. */
  readonly compared: readonly [Value, Value] | undefined;
}

export interface Decision {
  readonly startLine: number;
  readonly startColumn: number;
  readonly endLine: number;
  readonly endColumn: number;
  readonly sides: readonly [left: Side, right: Side];
}

const isWithin = (
  place: { readonly line: number; readonly column: number },
  span: Coverage.BranchOutcome
): boolean =>
  (place.line > span.startLine ||
    (place.line === span.startLine && place.column >= span.startColumn)) &&
  (place.line < span.endLine || (place.line === span.endLine && place.column <= span.endColumn));

/** Finds the condition in the source that sent the two runs different ways at a fork. */
export const explain = (
  atlas: Atlas.Atlas,
  left: Trace.Trace,
  right: Trace.Trace,
  fork: Fork,
  detail: Atlas.FunctionDetail
): Decision | undefined => {
  const sides = [
    { trace: left, frame: fork.frames[0] },
    { trace: right, frame: fork.frames[1] },
  ] as const;

  const outcomes = sides.map(({ trace, frame }) =>
    Coverage.branches(detail, frameHits(atlas, trace, frame))
  );

  const nextRegions = new Set(
    fork.next.flatMap((token) =>
      token !== undefined && token >= 0
        ? [token - (atlas.baseOfFunction[atlas.functionOfSite[token] ?? 0] ?? 0)]
        : []
    )
  );

  const candidates = (outcomes[0] ?? []).flatMap((one, index) => {
    const other = outcomes[1]?.[index];

    if (other === undefined) return [];

    const differs =
      one.whenTrue > 0 !== other.whenTrue > 0 || one.whenFalse > 0 !== other.whenFalse > 0;

    if (!differs) return [];

    const row = detail.branches[index];

    const leadsThere = [...(row?.[4] ?? []), ...(row?.[5] ?? [])].some((region) =>
      nextRegions.has(region)
    );

    return [{ one, other, leadsThere }];
  });

  const chosen = candidates.find(({ leadsThere }) => leadsThere) ?? candidates[0];

  if (chosen === undefined) return undefined;

  const comparedIn = (trace: Trace.Trace, frame: number): readonly [Value, Value] | undefined => {
    let latest: readonly [Value, Value] | undefined;

    for (const { event, site } of ownEvents(atlas, trace, frame)) {
      const comparison = detail.comparisons.find((candidate) => candidate.site === site);

      if (comparison === undefined || !isWithin(comparison, chosen.one)) continue;

      const one = valueAt(atlas, trace, event, 0);
      const other = valueAt(atlas, trace, event, 1);

      if (one !== undefined && other !== undefined) latest = [one, other];
    }

    return latest;
  };

  return {
    startLine: chosen.one.startLine,
    startColumn: chosen.one.startColumn,
    endLine: chosen.one.endLine,
    endColumn: chosen.one.endColumn,
    sides: [
      {
        whenTrue: chosen.one.whenTrue,
        whenFalse: chosen.one.whenFalse,
        compared: comparedIn(left, fork.frames[0]),
      },
      {
        whenTrue: chosen.other.whenTrue,
        whenFalse: chosen.other.whenFalse,
        compared: comparedIn(right, fork.frames[1]),
      },
    ],
  };
};
