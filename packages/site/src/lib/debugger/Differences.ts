import type { Atlas } from '@whatthepg/trace/Atlas';
import { compare } from '@whatthepg/trace/Fork';
import { notesOf, type Note } from '#lib/code/Values.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { overview, type Place } from '#lib/playground/Places.ts';
import type { Run } from '#lib/run/Run.ts';
import type { Pair, Side } from './Experiments.ts';

export interface Branch {
  readonly name: string;
  readonly file: string;
  readonly line: number;
  readonly code: string;
  readonly values: Pair<Note>;
}

const observation = (atlas: Atlas, run: Run, place: Place, side: Side) => {
  const frame = place.fork.frames[side];
  const until = place.fork.events[side];
  const { trace } = run;

  if (frame === undefined || trace.frames.isPartial[frame] || until >= trace.completeUntil)
    return undefined;

  if (trace.frames.functionIndex[frame] !== place.source.functionIndex) return undefined;

  return notesOf(atlas, trace, place.source, frame, until).findLast(
    (n) =>
      n.line >= place.line &&
      n.line <= place.lastLine &&
      n.subject.startsWith('comparison ') &&
      n.text === place.saw[side]
  );
};

/** Only list tests for which both recordings give the operands at the same comparison site. */
export const differences = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas,
  pair: Pair<Run>
) => {
  const comparison = compare(atlas, pair[0].trace, pair[1].trace);
  const { places } = await overview(atlas, pair, comparison.forks, lab.functionSource);
  const branches: Branch[] = [];

  for (const place of places) {
    const a = observation(atlas, pair[0], place, 0);
    const b = observation(atlas, pair[1], place, 1);

    if (!a || !b || a.subject !== b.subject || a.line !== b.line) continue;

    if (a.text.endsWith(' is true') === b.text.endsWith(' is true')) continue;
    branches.push({
      name: place.source.detail.name,
      file: place.source.path.split('/').at(-1) ?? place.source.path,
      line: a.line,
      code: place.source.lines[a.line - 1]?.trim() ?? '',
      values: [a, b],
    });
  }

  return { branches, partial: !comparison.isWhole };
};
