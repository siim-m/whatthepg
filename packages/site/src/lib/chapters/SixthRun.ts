import type * as Atlas from '@wyq/trace/Atlas';
import * as Schema from 'effect/Schema';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import type { Runner } from '#lib/run/Runner.ts';

export const prepareSql =
  'PREPARE recent(text) AS SELECT * FROM orders WHERE status = $1 ORDER BY placed_at DESC LIMIT 10';

export const sql = "EXECUTE recent('cancelled')";

/** Runs the same query once without PREPARE, so that the first bar isn't about cold caches. */
export const session = {
  name: 'sixth',
  setup: [
    "SELECT * FROM orders WHERE status = 'cancelled' ORDER BY placed_at DESC LIMIT 10",
    prepareSql,
  ],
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

export const Facts = Schema.Struct({ executions: Schema.Array(Execution) });

export type Facts = typeof Facts.Type;

const counterOf = (atlas: Atlas.Atlas, run: Run.Run): number =>
  Look.comparisonsIn(atlas, run.trace, 'choose_custom_plan')
    .map(([left, right]) => (right === 5 ? left : undefined))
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

const recordedExecutions = 8;

/** Runs the prepared statement again and again; the traces of the fifth and sixth run are kept. */
export const measure = async (
  atlas: Atlas.Atlas,
  runner: Runner
): Promise<{ readonly facts: Facts; readonly runs: ReadonlyArray<Run.Run> }> => {
  const executions: Array<Run.Run> = [];

  for (let count = 0; count < recordedExecutions; count += 1) {
    executions.push(await runner.run(session, sql));
  }

  return {
    facts: { executions: executions.map((run) => executionOf(atlas, run)) },
    runs: executions.slice(4, 6),
  };
};
