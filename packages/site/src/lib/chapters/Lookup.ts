import type { Run } from '#lib/run/Run.ts';
import { type Runner, runWarm } from '#lib/run/Runner.ts';

export const session = { name: 'shop', setup: [] };

export const sql = 'SELECT * FROM orders WHERE id = 42';

export const decimalSql = 'SELECT * FROM orders WHERE id = 42.0';

/** The same lookup by a whole number and by a decimal one. */
export const record = async (runner: Runner): Promise<ReadonlyArray<Run>> => [
  await runWarm(runner, session, sql),
  await runWarm(runner, session, decimalSql),
];
