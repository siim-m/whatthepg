import * as Schema from 'effect/Schema';
import * as Run from '#lib/run/Run.ts';
import { type Runner, runWarm } from '#lib/run/Runner.ts';
import { rowsRead } from './RowsRead.ts';

export const session = { name: 'shop', setup: [] };

export const sql = 'SELECT * FROM orders WHERE id = 42';

export const decimalSql = 'SELECT * FROM orders WHERE id = 42.0';

/** What the road sign says about one of the two lookups. */
export const Trip = Schema.Struct({
  /** With the recorder off, which would add more to the short run than to the long one. */
  milliseconds: Schema.Finite,
  /** With the recorder on, which is the run that the page opens with. */
  recordedMilliseconds: Schema.Finite,
  pages: Schema.Int,
  calls: Schema.Int,
  rowsRead: Schema.Int,
});

export type Trip = typeof Trip.Type;

export const Facts = Schema.Struct({ whole: Trip, decimal: Trip });

export type Facts = typeof Facts.Type;

/** How often each lookup is timed, to take the middle. */
export const timings = 9;

const middle = (values: ReadonlyArray<number>): number =>
  values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)] ?? 0;

const travel = async (
  runner: Runner,
  query: string
): Promise<{ readonly trip: Trip; readonly run: Run.Run }> => {
  const times: Array<number> = [];

  // WARNING: V8 compiles the recorder's code during its first runs, which would make the first recording look slow.
  await runWarm(runner, session, query);

  for (let time = 0; time < timings; time += 1) {
    times.push((await runner.run(session, query, { isRecorded: false })).milliseconds);
  }

  const run = await runner.run(session, query);

  return {
    run,
    trip: {
      milliseconds: middle(times),
      recordedMilliseconds: run.milliseconds,
      pages: Run.pages(run),
      calls: run.totals.calls,
      rowsRead: rowsRead(run),
    },
  };
};

/** The same lookup by a whole number and by a decimal one. */
export const measure = async (
  runner: Runner
): Promise<{ readonly facts: Facts; readonly runs: ReadonlyArray<Run.Run> }> => {
  const whole = await travel(runner, sql);
  const decimal = await travel(runner, decimalSql);

  return { facts: { whole: whole.trip, decimal: decimal.trip }, runs: [whole.run, decimal.run] };
};
