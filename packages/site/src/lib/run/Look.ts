import * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import * as Plan from '@whatthepg/trace/Plan';
import type * as Trace from '@whatthepg/trace/Trace';
import type { Run } from './Run.ts';

/** Calls of the named function that the log holds, in order. */
export const framesOf = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  name: string
): ReadonlyArray<number> => {
  const frames: Array<number> = [];

  for (let frame = 0; frame < trace.frames.count; frame += 1) {
    if (Atlas.nameOf(atlas, trace.frames.functionIndex[frame] ?? 0) === name) frames.push(frame);
  }

  return frames;
};

const asNumber = (value: Explain.Value | undefined): number =>
  value === undefined ? Number.NaN : Number(value.value);

/** Pairs of numbers that calls of the named function compared, in order. */
export const comparisonsIn = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  name: string
): ReadonlyArray<readonly [left: number, right: number]> =>
  framesOf(atlas, trace, name).flatMap((frame) =>
    [...Explain.ownEvents(atlas, trace, frame)].flatMap(({ event }) => {
      const site = trace.words[trace.offsets[event] ?? 0] ?? 0;

      return atlas.roleOfSite[site] === Atlas.roles.Comparison
        ? [
            [
              asNumber(Explain.valueAt(atlas, trace, event, 0)),
              asNumber(Explain.valueAt(atlas, trace, event, 1)),
            ] as const,
          ]
        : [];
    })
  );

/** Plan nodes that read a table or an index. */
export const scans = (run: Run): ReadonlyArray<Plan.PlanNode> =>
  run.plans
    .flatMap(Plan.nodes)
    .filter((node) => node['Relation Name'] !== undefined || node['Index Name'] !== undefined);

/** How often the named function was called, including calls the log leaves out. */
export const callsOf = (atlas: Atlas.Atlas, trace: Trace.Trace, name: string): number =>
  atlas.index.names.reduce(
    (total, candidate, index) =>
      candidate === name ? total + (trace.counts[atlas.baseOfFunction[index] ?? 0] ?? 0) : total,
    0
  );
