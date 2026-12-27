import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import { type Runner, usualWarmUps } from '#lib/run/Runner.ts';

export const prepareSql =
  'PREPARE recent(text) AS SELECT * FROM orders WHERE status = $1 ORDER BY placed_at DESC LIMIT 10';

export const sql = "EXECUTE recent('cancelled')";

const plainSql = "SELECT * FROM orders WHERE status = 'cancelled' ORDER BY placed_at DESC LIMIT 10";

export const session = {
  name: 'sixth',
  setup: [prepareSql],
  // WARNING: every EXECUTE counts, so a server that has to start over must repeat them.
  remembersReads: true,
};

export const Execution = Schema.Struct({
  milliseconds: Schema.Finite,
  pages: Schema.Int,
  calls: Schema.Int,
  estimate: Schema.Finite,
  index: Schema.String,
  /** What the counter of tailored plans held when Postgres compared it with 5. */
  counter: Schema.Int,
});

export type Execution = typeof Execution.Type;

export const Facts = Schema.Struct({
  executions: Schema.Array(Execution),
  /** The same statement once more, after ANALYZE and with a new general plan. */
  afterAnalyze: Execution,
  /** How many different statuses Postgres believes there are. */
  statuses: Schema.Int,
});

export type Facts = typeof Facts.Type;

/** SYNC: choose_custom_plan() in Postgres' plancache.c plans for the exact value this many times. */
export const tries = 5;

const counterOf = (atlas: Atlas.Atlas, run: Run.Run): number =>
  Look.comparisonsIn(atlas, run.trace, 'choose_custom_plan')
    .map(([left, right]) => (right === tries ? left : undefined))
    .find((left) => left !== undefined) ?? 0;

export const executionOf = (atlas: Atlas.Atlas, run: Run.Run): Execution => {
  const plan = run.plans[0];
  const scan = Look.scans(run)[0];

  return {
    milliseconds: run.milliseconds,
    pages: Run.pages(run),
    calls: run.totals.calls,
    estimate: plan?.['Total Cost'] ?? 0,
    index: scan?.['Index Name'] ?? '',
    counter: counterOf(atlas, run),
  };
};

/** Runs the query without PREPARE, so that the first bar isn't about cold caches and code that the browser has yet to compile. */
export const warmUp = async (runner: Runner): Promise<void> => {
  for (let count = 0; count < usualWarmUps; count += 1) await runner.run(session, plainSql);
};

const recordedExecutions = 8;

/** Runs the prepared statement again and again; the traces of the fifth and sixth run are kept. */
export const measure = async (
  atlas: Atlas.Atlas,
  runner: Runner
): Promise<{ readonly facts: Facts; readonly runs: ReadonlyArray<Run.Run> }> => {
  const executions: Array<Run.Run> = [];

  await warmUp(runner);

  for (let count = 0; count < recordedExecutions; count += 1) {
    executions.push(await runner.run(session, sql));
  }

  // WARNING: ANALYZE throws plans out only if it changes the table's row in pg_class, and here it doesn't.
  await runner.run(session, 'ANALYZE orders; DISCARD PLANS', { isRecorded: false });

  const afterAnalyze = await runner.run(session, sql);

  const counted = await runner.run(
    session,
    "SELECT n_distinct FROM pg_stats WHERE tablename = 'orders' AND attname = 'status'",
    { isRecorded: false }
  );

  return {
    facts: {
      executions: executions.map((run) => executionOf(atlas, run)),
      afterAnalyze: executionOf(atlas, afterAnalyze),
      statuses: Number(Run.rows(counted)[0]?.[0]),
    },
    runs: executions.slice(4, 6),
  };
};
