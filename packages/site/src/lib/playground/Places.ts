import type * as Atlas from '@wyq/trace/Atlas';
import * as Coverage from '@wyq/trace/Coverage';
import * as Explain from '@wyq/trace/Explain';
import type * as Fork from '@wyq/trace/Fork';
import * as Values from '#lib/code/Values.ts';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
import * as Format from '#lib/figures/Format.ts';
import type { Pair } from '#lib/run/Decide.ts';
import { type Aside, asideOf, type MainFork, mainForks, tellingBonus } from './MainForks.ts';

type Both<A> = readonly [a: A, b: A];

interface Verdict {
  readonly line: number;
  readonly lastLine: number;
  readonly hits: Both<Coverage.RegionHits>;
  readonly saw: Both<string>;
}

/** A fork as the reader sees it. */
export interface Place extends MainFork, Verdict {
  readonly source: FunctionSource;
}

const times = (count: number): string => Format.plural(count, 'time', 'times');

const loopAt = (atlas: Atlas.Atlas, pair: Pair, fork: Fork.Fork, detail: Atlas.FunctionDetail) => {
  const region = (fork.next[0] ?? 0) - (atlas.baseOfFunction[fork.functionIndex] ?? 0);

  const start = detail.regions.find(
    ([, , , , , [first, ...rest]]) => first === region && rest.length === 0
  );

  if (start === undefined || fork.rounds === undefined) return undefined;

  const hitsOf = (side: 0 | 1): Coverage.RegionHits =>
    Explain.frameHits(atlas, pair[side].trace, fork.frames[side] ?? 0);

  return {
    line: start[1],
    lastLine: start[1],
    hits: [hitsOf(0), hitsOf(1)],
    saw: [times(fork.rounds[0]), times(fork.rounds[1])],
  } satisfies Verdict;
};

// WARNING: only one of the runs ever got past here, so this goes by all calls of the function, and not by one.
const onlyOneWentOn = (
  atlas: Atlas.Atlas,
  pair: Pair,
  fork: Fork.Fork,
  detail: Atlas.FunctionDetail
): Verdict | undefined => {
  const base = atlas.baseOfFunction[fork.functionIndex] ?? 0;

  const hitsOf =
    (side: 0 | 1): Coverage.RegionHits =>
    (region) =>
      pair[side].trace.counts[base + region] ?? 0;

  const hits = [hitsOf(0), hitsOf(1)] as const;
  const [ofA, ofB] = hits.map((side) => Coverage.branches(detail, side));

  const at = (ofA ?? []).findIndex((a, index) => {
    const b = ofB?.[index];

    if (b === undefined || a.whenTrue + a.whenFalse === 0 || b.whenTrue + b.whenFalse === 0)
      return false;

    return a.whenTrue > 0 !== b.whenTrue > 0 || a.whenFalse > 0 !== b.whenFalse > 0;
  });

  const [a, b] = [ofA?.[at], ofB?.[at]];

  if (a === undefined || b === undefined) return undefined;

  const describe = ({ whenTrue, whenFalse }: Coverage.BranchOutcome): string =>
    [
      ...(whenTrue > 0 ? [`true ${times(whenTrue)}`] : []),
      ...(whenFalse > 0 ? [`false ${times(whenFalse)}`] : []),
    ].join(', ');

  return { line: a.startLine, lastLine: a.endLine, hits, saw: [describe(a), describe(b)] };
};

const wordsFor = { NotReached: 'never got here', Failed: 'ended in an error' } as const;

const longestPart = 60;

const partOf = (
  { lines, detail }: FunctionSource,
  { startLine, startColumn, endLine, endColumn }: Explain.Decision
): string | undefined => {
  const tidy = (text: string): string => text.trim().replaceAll(/\s+/gu, ' ');

  const before = tidy(
    `${lines[startLine - 2] ?? ''} ${(lines[startLine - 1] ?? '').slice(0, startColumn - 1)}`
  );

  const after = tidy(`${(lines[endLine - 1] ?? '').slice(endColumn - 1)} ${lines[endLine] ?? ''}`);
  const isPart = /(?:&&|\|\|)[\s(!]*$/u.test(before) || /^[\s)]*(?:&&|\|\|)/u.test(after);

  // WARNING: every condition inside a macro has the place where the macro is used.
  const isInsideMacro =
    detail.branches.filter(
      ([line, column, lastLine, lastColumn]) =>
        line === startLine &&
        column === startColumn &&
        lastLine === endLine &&
        lastColumn === endColumn
    ).length > 1;

  if (!isPart && !isInsideMacro) return undefined;

  const text = tidy(
    startLine === endLine
      ? (lines[startLine - 1] ?? '').slice(startColumn - 1, endColumn - 1)
      : [
          (lines[startLine - 1] ?? '').slice(startColumn - 1),
          ...lines.slice(startLine, endLine - 1),
          (lines[endLine - 1] ?? '').slice(0, endColumn - 1),
        ].join(' ')
  );

  const name = text.length > longestPart ? `${text.slice(0, longestPart)}…` : text;

  return isInsideMacro ? `part of ${name}` : name;
};

const turnAt = (
  atlas: Atlas.Atlas,
  pair: Pair,
  fork: Fork.Fork,
  source: FunctionSource
): Verdict | undefined => {
  const decision = Explain.explain(atlas, [pair[0].trace, pair[1].trace], fork, source.detail);
  const [frameOfA, frameOfB] = fork.frames;

  if (decision === undefined || frameOfA === undefined || frameOfB === undefined) return undefined;

  const { startLine: line, endLine: lastLine, sides } = decision;

  const base = atlas.baseOfFunction[fork.functionIndex] ?? 0;

  const seenBy = (side: 0 | 1, frame: number): string => {
    // WARNING: of a comparison that repeats, the log has only the first ones, and not the one that decided.
    const repeated = new Set(
      [...(pair[side].trace.repeats.get(frame)?.keys() ?? [])].map(
        (site) => `comparison ${site - base}`
      )
    );

    const note = Values.notesOf(
      atlas,
      pair[side].trace,
      source,
      frame,
      fork.events[side] - 1
    ).findLast(
      (candidate) =>
        candidate.line >= line && candidate.line <= lastLine && !repeated.has(candidate.subject)
    );

    const { outcome } = sides[side];

    if (outcome === 'NotReached' || outcome === 'Failed') return wordsFor[outcome];

    if (note?.text.endsWith(` is ${outcome}`) === true) return note.text;

    const part = partOf(source, decision);

    return part === undefined ? String(outcome) : `${part} is ${outcome}`;
  };

  return {
    line,
    lastLine,
    hits: [
      Explain.frameHits(atlas, pair[0].trace, frameOfA),
      Explain.frameHits(atlas, pair[1].trace, frameOfB),
    ],
    saw: [seenBy(0, frameOfA), seenBy(1, frameOfB)],
  };
};

const verdictOn = (
  atlas: Atlas.Atlas,
  pair: Pair,
  fork: Fork.Fork,
  source: FunctionSource
): Verdict | undefined => {
  switch (fork.kind) {
    case 'Rounds':
      return loopAt(atlas, pair, fork, source.detail);
    case 'Later':
      return onlyOneWentOn(atlas, pair, fork, source.detail);
    case 'Turn':
      return turnAt(atlas, pair, fork, source);
  }
};

const maxPlaces = 14;

// WARNING: a macro called like this can hold a condition, which the reader then doesn't see.
const hidesCondition = /^\s*(?:\w+\s*=\s*)?[A-Z][A-Z0-9_]*\(.*\);\s*$/u;

const loopPattern = /^\s*(?:for|foreach\w*|for\w+|while|\} while)\s*\(/u;

// WARNING: that one list is longer than another says less than its numbers make it look.
const weightOf = ({ weight }: MainFork, { line }: Verdict, { lines }: FunctionSource): number =>
  loopPattern.test(lines[line - 1] ?? '') ? weight - tellingBonus : weight;

export interface Overview {
  /** The places worth looking at, in the order the runs came to them. */
  readonly places: ReadonlyArray<Place>;
  /** How many forks there are in all. */
  readonly total: number;
  /** What the forks that aren't shown are about, as far as it says nothing about the query. */
  readonly asides: ReadonlySet<Aside>;
}

/** Picks the forks that say most, and finds the line of code that each is about. */
export const overview = async (
  atlas: Atlas.Atlas,
  pair: Pair,
  forks: ReadonlyArray<Fork.Fork>,
  functionSource: (functionIndex: number) => Promise<FunctionSource>
): Promise<Overview> => {
  const candidates = await Promise.all(
    mainForks(atlas, [pair[0].trace, pair[1].trace], forks).map(async (entry) => {
      const source = await functionSource(entry.fork.functionIndex);
      const verdict = verdictOn(atlas, pair, entry.fork, source);

      return verdict === undefined || hidesCondition.test(source.lines[verdict.line - 1] ?? '')
        ? []
        : [{ ...entry, ...verdict, source, weight: weightOf(entry, verdict, source) }];
    })
  );

  const byLine = new Map<string, Place>();

  for (const place of candidates.flat().toSorted((one, other) => other.weight - one.weight)) {
    const key = `${place.fork.functionIndex}:${place.line}`;
    const known = byLine.get(key);

    byLine.set(key, known === undefined ? place : { ...known, times: known.times + place.times });
  }

  return {
    places: [...byLine.values()]
      .slice(0, maxPlaces)
      .toSorted((one, other) => one.fork.events[0] - other.fork.events[0]),
    total: forks.length,
    asides: new Set(forks.flatMap(({ functionIndex }) => asideOf(atlas, functionIndex) ?? [])),
  };
};

/** Which place to open at: the wanted one, or the first that tells why the runs differ. */
export const startAt = (
  places: ReadonlyArray<Place>,
  wanted?: { readonly functionName: string; readonly line: number }
): number => {
  const asked = places.findIndex(
    ({ source, line, lastLine }) =>
      source.detail.name === wanted?.functionName && wanted.line >= line && wanted.line <= lastLine
  );

  const telling = places.findIndex(({ weight }) => weight >= tellingBonus);
  const heaviest = Math.max(...places.map(({ weight }) => weight));

  return (
    [asked, telling, places.findIndex(({ weight }) => weight === heaviest), 0].find(
      (index) => index !== -1
    ) ?? 0
  );
};
