import type * as Atlas from '@wyq/trace/Atlas';
import type * as Coverage from '@wyq/trace/Coverage';
import * as Explain from '@wyq/trace/Explain';
import type * as Fork from '@wyq/trace/Fork';
import * as Values from '#lib/code/Values.ts';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
import type { Pair } from '#lib/run/Decide.ts';

/** A fork as the reader sees it: the line it happened at, and what each run did there. */
export interface Place {
  readonly source: FunctionSource;
  readonly line: number;
  readonly lastLine: number;
  readonly hits: readonly [a: Coverage.RegionHits, b: Coverage.RegionHits];
  /** Such as `23 != 1,700 is true`, or `41 times`. */
  readonly saw: readonly [a: string | undefined, b: string | undefined];
}

const sides = [0, 1] as const;

const times = (count: number): string =>
  count === 0 ? 'never' : `${Values.formatNumber(count)} ${count === 1 ? 'time' : 'times'}`;

const lineOfRegion = (
  { regions, line }: Atlas.FunctionDetail,
  region: number | undefined
): number | undefined =>
  region === 0
    ? line
    : regions.find(([, , , , , count]) => count.length === 1 && count[0] === region)?.[1];

/** Finds the line of code that a fork is about, and puts what each run saw there into words. */
export const placeOf = (
  atlas: Atlas.Atlas,
  pair: Pair,
  fork: Fork.Fork,
  source: FunctionSource
): Place => {
  const { detail } = source;
  const base = atlas.baseOfFunction[fork.functionIndex] ?? 0;
  const site = fork.next.find((token) => token !== undefined && token >= 0);

  // WARNING: where only one run ever got here, or only the number of rounds differs, single calls say little.
  if (fork.kind !== 'Turn') {
    const line = lineOfRegion(detail, site === undefined ? undefined : site - base) ?? detail.line;
    const counts = fork.rounds ?? sides.map((side) => pair[side].trace.counts[site ?? 0] ?? 0);

    const hitsOf = (side: 0 | 1): Coverage.RegionHits => {
      const frame = fork.frames[side];

      return fork.kind === 'Rounds' && frame !== undefined
        ? Explain.frameHits(atlas, pair[side].trace, frame)
        : (region) => pair[side].trace.counts[base + region] ?? 0;
    };

    return {
      source,
      line,
      lastLine: line,
      hits: [hitsOf(0), hitsOf(1)],
      saw: [times(counts[0] ?? 0), times(counts[1] ?? 0)],
    };
  }

  const decision = Explain.explain(atlas, [pair[0].trace, pair[1].trace], fork, detail);

  const lastRegionBefore = (side: 0 | 1): number | undefined => {
    const frame = fork.frames[side];
    let latest: number | undefined;

    if (frame === undefined) return undefined;

    for (const { event, site: at } of Explain.ownEvents(atlas, pair[side].trace, frame)) {
      if (event >= fork.events[side]) break;

      latest = lineOfRegion(detail, at) ?? latest;
    }

    return latest;
  };

  const line =
    decision?.startLine ??
    lineOfRegion(detail, site === undefined ? undefined : site - base) ??
    lastRegionBefore(0) ??
    detail.line;

  const lastLine = decision?.endLine ?? line;

  const seenBy = (side: 0 | 1): string | undefined => {
    const frame = fork.frames[side];

    if (frame === undefined) return undefined;

    const note = Values.notesOf(
      atlas,
      pair[side].trace,
      source,
      frame,
      fork.events[side] - 1
    ).findLast((candidate) => candidate.line >= line && candidate.line <= lastLine);

    const outcome = decision?.sides[side].outcome;
    const isAboutOutcome = note === undefined || outcome === undefined;

    return isAboutOutcome || note.text.endsWith(` is ${outcome}`)
      ? (note?.text ?? outcome?.toString())
      : String(outcome);
  };

  const hitsOf = (side: 0 | 1): Coverage.RegionHits => {
    const frame = fork.frames[side];

    return frame === undefined ? () => 0 : Explain.frameHits(atlas, pair[side].trace, frame);
  };

  return {
    source,
    line,
    lastLine,
    hits: [hitsOf(0), hitsOf(1)],
    saw: [seenBy(0), seenBy(1)],
  };
};
