import * as Atlas from '@whatthepg/trace/Atlas';
import type { Run } from './Run.ts';

/** A stretch of a run, from the call that starts it to the call that starts the next. */
export interface Phase {
  readonly name: string;
  readonly from: number;
  readonly to: number;
}

const starts = [
  { name: 'Parse', functions: ['pg_parse_query'] },
  { name: 'Analyze', functions: ['pg_analyze_and_rewrite_fixedparams', 'transformStmt'] },
  { name: 'Plan', functions: ['pg_plan_queries', 'GetCachedPlan'] },
  { name: 'Execute', functions: ['ExecutorStart', 'PortalRun'] },
] as const;

/** Splits a run into the stages every query goes through, by the first call of each. */
export const phasesOf = (atlas: Atlas.Atlas, { trace }: Run): ReadonlyArray<Phase> => {
  const first = new Map<string, number>();

  for (let frame = trace.frames.count - 1; frame >= 0; frame -= 1) {
    first.set(
      Atlas.nameOf(atlas, trace.frames.functionIndex[frame] ?? 0),
      trace.frames.start[frame] ?? 0
    );
  }

  const found = starts.flatMap(({ name, functions }) => {
    const at = functions.flatMap((candidate) => first.get(candidate) ?? []);

    return at.length === 0 ? [] : [{ name, from: Math.min(...at) }];
  });

  const ordered = found.filter(
    ({ from }, index) => index === 0 || from > (found[index - 1]?.from ?? 0)
  );

  return ordered.map(({ name, from }, index) => ({
    name,
    from: index === 0 ? 0 : from,
    to: ordered[index + 1]?.from ?? trace.eventCount,
  }));
};
