import * as Schema from 'effect/Schema';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import { type Runner, runWarm } from '#lib/run/Runner.ts';
import type { Session } from '#lib/run/Session.ts';

const namesakesInReykjavik = `SELECT a.email, b.email
FROM users a JOIN users b ON a.name = b.name AND a.city = b.city AND a.id < b.id
WHERE a.city = 'Reykjavik'`;

export const extraCondition = "AND a.country = 'Iceland'";

export const sqlFor = (hasCondition: boolean): string =>
  hasCondition ? `${namesakesInReykjavik} ${extraCondition}` : namesakesInReykjavik;

const signUp = (count: number): string =>
  `INSERT INTO users SELECT 10000 + ${count}, name, 'new' || id || '@example.com', 'Iceland', 'Reykjavik', now() FROM users WHERE id = ${count}`;

export const maxSignUps = 5;

/** The shop after a number of people from Reykjavik have joined. */
export const sessionAfter = (signUps: number): Session => ({
  name: `iceland-${signUps}`,
  setup: [
    ...Array.from({ length: signUps }, (_, index) => signUp(index + 1)),
    ...(signUps === 0 ? [] : ['ANALYZE users']),
  ],
});

export const Measured = Schema.Struct({
  signUps: Schema.Int,
  hasCondition: Schema.Boolean,
  milliseconds: Schema.Finite,
  calls: Schema.Int,
  rows: Schema.Int,
  /** How many users the planner expected to match in Reykjavik, and how many did. */
  expected: Schema.Int,
  actual: Schema.Int,
  join: Schema.String,
  /** How many times the plan went through users, all scans together. */
  passes: Schema.Int,
});

export type Measured = typeof Measured.Type;

export const Facts = Schema.Struct({ measured: Schema.Array(Measured) });

export type Facts = typeof Facts.Type;

export const measuredOf = (run: Run.Run, signUps: number, hasCondition: boolean): Measured => {
  const join = run.plans[0];
  const people = Look.scans(run).find((node) => node.Alias === 'a');

  return {
    signUps,
    hasCondition,
    milliseconds: run.milliseconds,
    calls: run.totals.calls,
    rows: Run.rows(run).length,
    expected: people?.['Plan Rows'] ?? 0,
    actual: people?.['Actual Rows'] ?? 0,
    join: join?.['Node Type'] ?? '',
    passes: Look.scans(run).reduce((total, scan) => total + (scan['Actual Loops'] ?? 0), 0),
  };
};

export const measure = async (
  runner: Runner
): Promise<{ readonly facts: Facts; readonly runs: ReadonlyArray<Run.Run> }> => {
  const measured: Array<Measured> = [];
  const runs: Array<Run.Run> = [];

  for (let signUps = 0; signUps <= maxSignUps; signUps += 1) {
    for (const hasCondition of [false, true]) {
      const run = await runWarm(runner, sessionAfter(signUps), sqlFor(hasCondition));

      measured.push(measuredOf(run, signUps, hasCondition));

      if (signUps === 0) runs.push(run);
    }
  }

  return { facts: { measured }, runs };
};
