import * as Atlas from '@whatthepg/trace/Atlas';
import type * as Coverage from '@whatthepg/trace/Coverage';
import * as Explain from '@whatthepg/trace/Explain';
import * as Fork from '@whatthepg/trace/Fork';
import * as Values from '#lib/code/Values.ts';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
import * as Look from './Look.ts';
import type { Run } from './Run.ts';

/** Two runs of the same or nearly the same query; the first is the direct road, printed in blue. */
export type Pair = readonly [a: Run, b: Run];

const comparisons = new WeakMap<Run, Map<Run, Fork.Comparison>>();

/** Where two runs parted, worked out once for each pair. */
export const compare = (atlas: Atlas.Atlas, [a, b]: Pair): Fork.Comparison => {
  const known = comparisons.get(a) ?? new Map<Run, Fork.Comparison>();
  const comparison = known.get(b) ?? Fork.compare(atlas, a.trace, b.trace);

  known.set(b, comparison);
  comparisons.set(a, known);

  return comparison;
};

export interface Decision {
  readonly source: FunctionSource;
  /** What each run did in the call where they parted, or in its first call of the function. */
  readonly hits: ReadonlyArray<Coverage.RegionHits>;
  readonly notes: readonly [ReadonlyArray<Values.Note>, ReadonlyArray<Values.Note>];
}

/** Finds the call of `name` in which two runs part at `line`, or the given one, and what each saw there. */
export const decide = async (
  atlas: Atlas.Atlas,
  pair: Pair,
  name: string,
  line: number,
  call: number | undefined,
  functionSource: (functionIndex: number) => Promise<FunctionSource>
): Promise<Decision | undefined> => {
  const [a, b] = pair;

  const forks = compare(atlas, pair).forks.filter(
    ({ functionIndex }) => Atlas.nameOf(atlas, functionIndex) === name
  );

  const [callOfA, callOfB] = [a, b].map((run) => Look.framesOf(atlas, run.trace, name)[call ?? 0]);

  const functionIndex =
    forks[0]?.functionIndex ??
    a.trace.frames.functionIndex[callOfA ?? -1] ??
    b.trace.frames.functionIndex[callOfB ?? -1];

  if (functionIndex === undefined) return undefined;

  const source = await functionSource(functionIndex);

  const notesFor = (
    run: Run,
    frame: number | undefined,
    until?: number
  ): ReadonlyArray<Values.Note> =>
    frame === undefined ? [] : Values.notesOf(atlas, run.trace, source, frame, until);

  const hitsFor = (run: Run, frame: number | undefined): Coverage.RegionHits =>
    frame === undefined ? () => 0 : Explain.frameHits(atlas, run.trace, frame);

  const read = (
    frames: Fork.Fork['frames'],
    until: readonly [number?, number?] = []
  ): Decision => ({
    source,
    hits: [hitsFor(a, frames[0]), hitsFor(b, frames[1])],
    notes: [notesFor(a, frames[0], until[0]), notesFor(b, frames[1], until[1])],
  });

  const answerAt = (notes: ReadonlyArray<Values.Note>): string | undefined =>
    notes.findLast((note) => note.line === line)?.text.split(' is ')[1];

  if (call !== undefined) return read([callOfA, callOfB]);

  // WARNING: runs can part in a function many times over, and only some of those are about this line.
  for (const { frames, events } of forks) {
    const decision = read(frames, events);
    const [one, other] = decision.notes.map(answerAt);

    if (one !== undefined && other !== undefined && one !== other) return decision;
  }

  return read(forks[0]?.frames ?? [callOfA, callOfB]);
};
