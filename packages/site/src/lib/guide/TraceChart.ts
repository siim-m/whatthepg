import type { Atlas } from '@whatthepg/trace/Atlas';
import type { CostTest, Decision } from '#lib/debugger/LimitEvidence.ts';
import { planChecks } from '#lib/debugger/PlanChecks.ts';
import { phasesOf } from '#lib/run/Phases.ts';
import type { Run } from '#lib/run/Run.ts';

const width = 880;

/** Project the real call intervals to display columns. Adjacent sub-pixel calls share a mark. */
export const chartOf = (atlas: Atlas, run: Run) => {
  const phases = phasesOf(atlas, run);
  const { frames, eventCount } = run.trace;
  const levels = frames.depth.subarray(0, frames.count).reduce((max, n) => Math.max(max, n), 0) + 1;
  const rows = phases.map(() => Array.from({ length: levels }, () => new Uint8Array(width)));
  let stage = 0;

  for (let f = 0; f < frames.count; f++) {
    const start = frames.start[f] ?? 0;
    const end = (frames.end[f] ?? start) + 1;

    while (stage < phases.length - 1 && start >= (phases[stage]?.to ?? eventCount)) stage++;
    const row = rows[stage]?.[frames.depth[f] ?? 0];

    if (!row) continue;
    const x = Math.floor((width * start) / eventCount);
    const stop = Math.max(x + 1, Math.floor((width * end) / eventCount));
    row.fill(1, x, stop - x > 3 ? stop - 1 : stop);
  }

  const commands = rows.map((lines) =>
    lines
      .map((row, level) => {
        let path = '';

        for (let i = 0; i < row.length; i++) {
          if (!row[i]) continue;
          const start = i;

          while (row[i + 1]) i++;
          path += 'M' + start + ' ' + ((levels - 1 - level) * 6 + 3) + 'H' + (i + 1);
        }

        return path;
      })
      .join('')
  );

  return {
    width,
    height: levels * 6,
    events: eventCount,
    parts: phases.map((p, i) => ({ ...p, path: commands[i] ?? '' })),
  };
};

export type TraceChart = ReturnType<typeof chartOf>;

/** The comparison has an exact site. The return's source location comes from the executed regions. */
export const returnAfter = (test: CostTest, run: Run) => {
  const { call } = test;
  const exit = call.steps.at(-1);

  if (
    !exit ||
    !test.passed ||
    test.operator !== '<' ||
    exit.event !== call.end ||
    exit.event <= test.event ||
    exit.event >= run.trace.completeUntil ||
    exit.line !== test.line + 1 ||
    call.returned !== 'returns -1' ||
    run.trace.frames.isPartial[call.frame] ||
    run.trace.gaps.has(call.frame)
  )
    return undefined;
  const code = call.source.lines[exit.line - 1]?.trim();

  if (code !== 'return -1;') return undefined;

  return { line: exit.line, event: exit.event, code };
};

export const comparisonClip = (decision: Decision) =>
  planChecks(decision).map(({ test, title, text }) => ({
    event: test.event,
    line: test.line,
    expression: test.expression,
    passed: test.passed,
    left: test.left,
    right: test.right,
    operator: test.operator,
    dateFirst:
      test === decision.reverse ||
      test === decision.final ||
      (test === decision.startup && decision.margin.passed),
    file: test.call.source.path.split('/').at(-1),
    fn: test.call.source.detail.name,
    title,
    text,
  }));

export interface PreviewRun {
  readonly chart: TraceChart;
  readonly checks: ReturnType<typeof comparisonClip>;
  readonly sql: string;
  readonly limit: number;
  readonly checked: number;
}
