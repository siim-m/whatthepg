import * as Atlas from './Atlas.ts';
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
  /** An address, which only its being 0 says anything about. */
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
    case 'W':
    case 'u':
    case 'k':
      return { _tag: 'Integer', value: word };
    case 'B':
    case 'b':
      return { _tag: 'Boolean', value: word !== 0 };
    case 'P':
      return { _tag: 'Pointer', value: word };
    case 'Y':
    case 'I':
    case 'C':
      return {
        _tag: 'BigInteger',
        value: Trace.bigintAt(trace.words, offset + 1 + operand * 2, true),
      };
    case 'V':
    case 'U':
    case 'K':
      return {
        _tag: 'BigInteger',
        value: Trace.bigintAt(trace.words, offset + 1 + operand * 2, false),
      };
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

/** How often a single call ran each region: in all, or only up to an event. */
export const frameHits = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  frame: number,
  until = Number.POSITIVE_INFINITY
): Coverage.RegionHits => {
  const hits = new Map<number, number>();
  const base = atlas.baseOfFunction[trace.frames.functionIndex[frame] ?? 0] ?? 0;

  for (const { event, site } of ownEvents(atlas, trace, frame)) {
    if (event > until) break;

    hits.set(site, (hits.get(site) ?? 0) + 1);
  }

  // WARNING: the log can pick a call up part way through, which leaves out that it was entered.
  hits.set(0, 1);

  if (until === Number.POSITIVE_INFINITY) {
    for (const [site, count] of trace.repeats.get(frame) ?? []) hits.set(site - base, count);
  }

  return (region) => hits.get(region) ?? 0;
};

/** What a condition came to in one run. */
export type Outcome = boolean | 'NotReached' | 'Failed';

export interface Side {
  /** What the condition came to, unless the run never got to it or an error ended its call. */
  readonly outcome: Outcome;
  /** The last pair of numbers it compared before the runs parted. */
  readonly compared: readonly [Value, Value] | undefined;
}

export interface Decision {
  readonly startLine: number;
  readonly startColumn: number;
  readonly endLine: number;
  readonly endColumn: number;
  readonly sides: readonly [left: Side, right: Side];
}

type Branch = Atlas.FunctionDetail['branches'][number];

const isWithin = (
  place: { readonly line: number; readonly column: number },
  [startLine, startColumn, endLine, endColumn]: Branch
): boolean =>
  (place.line > startLine || (place.line === startLine && place.column >= startColumn)) &&
  (place.line < endLine || (place.line === endLine && place.column <= endColumn));

const isOnly = (count: ReadonlyArray<number>, region: number): boolean =>
  count.length === 1 && count[0] === region;

const outcomeIfNextIs = (
  [, , , , whenTrue, whenFalse]: Branch,
  region: number | undefined
): boolean | undefined => {
  if (region === undefined) return undefined;

  if (isOnly(whenTrue, region)) return true;

  return isOnly(whenFalse, region) ? false : undefined;
};

const endedInError = (atlas: Atlas.Atlas, trace: Trace.Trace, frame: number): boolean => {
  const end = trace.frames.end[frame] ?? 0;
  const site = trace.words[trace.offsets[end] ?? 0] ?? 0;

  const hasReturned =
    atlas.roleOfSite[site] === Atlas.roles.Exit &&
    atlas.functionOfSite[site] === trace.frames.functionIndex[frame];

  // WARNING: a log that is full ends in the middle of calls too.
  return !hasReturned && end < trace.eventCount - 1;
};

const followsError = (atlas: Atlas.Atlas, trace: Trace.Trace, event: number): boolean => {
  const siteAt = (at: number): number => trace.words[trace.offsets[at] ?? 0] ?? 0;
  let at = siteAt(event) === Trace.unwound ? event : event - 1;

  while (at > 0 && siteAt(at) >= atlas.index.firstSite) {
    const role = atlas.roleOfSite[siteAt(at)];

    if (role !== Atlas.roles.Value && role !== Atlas.roles.Comparison) return false;

    at -= 1;
  }

  return siteAt(at) === Trace.unwound;
};

const placeBefore = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  frame: number,
  until: number,
  detail: Atlas.FunctionDetail
): { readonly line: number; readonly column: number } => {
  let place = { line: 0, column: 0 };

  for (const { event, site } of ownEvents(atlas, trace, frame)) {
    if (event >= until) break;

    const region = detail.regions.find(
      ([kind, , , , , count]) => kind === 'Code' && isOnly(count, site)
    );

    if (region !== undefined) place = { line: region[1], column: region[2] };
  }

  return place;
};

/** Finds the condition in the source that sent two runs different ways, from where each went next. */
export const explain = (
  atlas: Atlas.Atlas,
  runs: readonly [left: Trace.Trace, right: Trace.Trace],
  fork: Fork,
  detail: Atlas.FunctionDetail
): Decision | undefined => {
  const base = atlas.baseOfFunction[fork.functionIndex] ?? 0;

  const [left, right] = fork.next.map((token) =>
    token === undefined || token < 0 ? undefined : token - base
  );

  const calls = ([0, 1] as const).map((side) => {
    const frame = fork.frames[side];

    return frame === undefined
      ? undefined
      : {
          hasFailed:
            endedInError(atlas, runs[side], frame) ||
            followsError(atlas, runs[side], fork.events[side]),
          branches: Coverage.branches(detail, frameHits(atlas, runs[side], frame)),
        };
  });

  // WARNING: that one run turned off doesn't mean that the other came to the same condition.
  const outcomeBeside = (
    side: 0 | 1,
    branch: number,
    others: boolean | undefined
  ): Outcome | undefined => {
    const call = calls[side];
    const counted = call?.branches[branch];

    if (others === undefined || call === undefined || counted === undefined) return undefined;

    // WARNING: after an error, code that was never reached counts as skipped.
    if (call.hasFailed) return 'Failed';

    if (counted.whenTrue + counted.whenFalse === 0) return 'NotReached';

    return (others ? counted.whenFalse : counted.whenTrue) > 0 ? !others : undefined;
  };

  const judged = detail.branches.flatMap((branch, index) => {
    const [one, other] = [outcomeIfNextIs(branch, left), outcomeIfNextIs(branch, right)];

    const [first, second] = [
      one ?? outcomeBeside(0, index, other),
      other ?? outcomeBeside(1, index, one),
    ];

    return first === undefined || second === undefined || first === second
      ? []
      : [{ branch, outcomes: [first, second] as const }];
  });

  const [frame] = fork.frames;

  const since =
    frame === undefined || judged.length < 2
      ? { line: 0, column: 0 }
      : placeBefore(atlas, runs[0], frame, fork.events[0], detail);

  // WARNING: in a loop, the next round's conditions fit too, and they come earlier in the source.
  const isAhead = ({ branch: [line, column] }: (typeof judged)[number]): boolean =>
    line > since.line || (line === since.line && column >= since.column);

  const isSure = ({ outcomes }: (typeof judged)[number]): boolean =>
    outcomes.every((outcome) => outcome === true || outcome === false);

  const chosen =
    judged.find((entry) => isSure(entry) && isAhead(entry)) ??
    judged.find(isSure) ??
    judged.find(isAhead) ??
    judged[0];

  if (chosen === undefined) return undefined;

  const { branch, outcomes } = chosen;

  const comparedIn = (side: 0 | 1): Side['compared'] => {
    const frame = fork.frames[side];
    let latest: Side['compared'];

    if (frame === undefined) return undefined;

    for (const { event, site } of ownEvents(atlas, runs[side], frame)) {
      if (event >= fork.events[side]) break;

      const comparison = detail.comparisons.find((candidate) => candidate.site === site);

      if (comparison === undefined || !isWithin(comparison, branch)) continue;

      // WARNING: of a comparison that repeats, the log has only the first ones, and not the one that decided.
      if (runs[side].repeats.get(frame)?.has(base + site) === true) continue;

      const [one, other] = [
        valueAt(atlas, runs[side], event, 0),
        valueAt(atlas, runs[side], event, 1),
      ];

      if (one !== undefined && other !== undefined) latest = [one, other];
    }

    return latest;
  };

  const [startLine, startColumn, endLine, endColumn] = branch;

  return {
    startLine,
    startColumn,
    endLine,
    endColumn,
    sides: [
      { outcome: outcomes[0], compared: comparedIn(0) },
      { outcome: outcomes[1], compared: comparedIn(1) },
    ],
  };
};
