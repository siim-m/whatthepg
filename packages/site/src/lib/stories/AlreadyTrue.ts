import * as Schema from 'effect/Schema';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import { middle, type Runner, runWarm } from '#lib/run/Runner.ts';
import type { Session } from '#lib/run/Session.ts';

const namesakesInReykjavik = `SELECT a.email, b.email
FROM users a JOIN users b ON a.name = b.name AND a.city = b.city AND a.id < b.id
WHERE a.city = 'Reykjavik'`;

export const extraCondition = "AND a.country = 'Iceland'";

export const sqlFor = (hasCondition: boolean): string =>
  hasCondition ? `${namesakesInReykjavik} ${extraCondition}` : namesakesInReykjavik;

const analyze = 'ANALYZE users';

/** Adds the next person from Reykjavik and lets Postgres take notice. */
export const signUp = (number: number): string =>
  `INSERT INTO users SELECT 10000 + ${number}, name, 'new' || id || '@example.com', 'Iceland', 'Reykjavik', now() FROM users WHERE id = ${number}; ${analyze}`;

export const maxSignUps = 5;

export const session = { name: 'iceland', setup: [] };

const sessionWithStatistics = {
  name: 'iceland-statistics',
  setup: ['CREATE STATISTICS users_place ON city, country FROM users', analyze],
};

export const Measured = Schema.Struct({
  signUps: Schema.Int,
  hasCondition: Schema.Boolean,
  milliseconds: Schema.Finite,
  calls: Schema.Int,
  rows: Schema.Int,
  /** How many users the planner expected to match in Reykjavik, and how many did. */
  expected: Schema.Int,
  actual: Schema.Int,
  /** The join, and what a nested loop repeats. */
  plan: Schema.String,
  /** How often the plan started to read the table of users, and how many it read in all. */
  scans: Schema.Int,
  usersRead: Schema.Int,
});

export type Measured = typeof Measured.Type;

export const Facts = Schema.Struct({
  users: Schema.Int,
  measured: Schema.Array(Measured),
  /** The query with the condition, once Postgres knows which cities and countries go together. */
  withStatistics: Measured,
});

export type Facts = typeof Facts.Type;

const planOf = (run: Run.Run): string => {
  const join = run.plans.at(-1);
  const inner = join?.Plans?.[1];

  if (join === undefined) return '';

  return join['Node Type'] === 'Nested Loop' && inner !== undefined
    ? `Nested Loop over ${inner['Node Type']}`
    : join['Node Type'];
};

export const measuredOf = (run: Run.Run, signUps: number, hasCondition: boolean): Measured => {
  const scans = Look.scans(run);
  const people = scans.find((node) => node.Alias === 'a');

  return {
    signUps,
    hasCondition,
    milliseconds: run.milliseconds,
    calls: run.totals.calls,
    rows: Run.rows(run).length,
    expected: people?.['Plan Rows'] ?? 0,
    actual: people?.['Actual Rows'] ?? 0,
    plan: planOf(run),
    scans: scans.reduce((total, scan) => total + (scan['Actual Loops'] ?? 0), 0),
    usersRead: Math.round(
      scans.reduce(
        (total, scan) =>
          total +
          ((scan['Actual Rows'] ?? 0) + (scan['Rows Removed by Filter'] ?? 0)) *
            (scan['Actual Loops'] ?? 0),
        0
      )
    ),
  };
};

const timingsWhenBuilt = 5;

const timeWarm = async (
  runner: Runner,
  session: Session,
  sql: string
): Promise<{ readonly run: Run.Run; readonly milliseconds: number }> => {
  const run = await runWarm(runner, session, sql);
  const times = [run.milliseconds];

  while (times.length < timingsWhenBuilt) times.push((await runner.run(session, sql)).milliseconds);

  return { run, milliseconds: middle(times) };
};

export const measure = async (
  runner: Runner
): Promise<{ readonly facts: Facts; readonly runs: ReadonlyArray<Run.Run> }> => {
  const measured: Array<Measured> = [];
  const runs: Array<Run.Run> = [];

  const counted = await runner.run(session, 'SELECT count(*) FROM users', { isRecorded: false });

  for (let signUps = 0; signUps <= maxSignUps; signUps += 1) {
    if (signUps > 0) await runner.run(session, signUp(signUps), { isRecorded: false });

    for (const hasCondition of [false, true]) {
      const { run, milliseconds } = await timeWarm(runner, session, sqlFor(hasCondition));

      measured.push({ ...measuredOf(run, signUps, hasCondition), milliseconds });

      if (signUps === 0) runs.push(run);
    }
  }

  const helped = await timeWarm(runner, sessionWithStatistics, sqlFor(true));

  return {
    facts: {
      users: Number(Run.rows(counted)[0]?.[0]),
      measured,
      withStatistics: { ...measuredOf(helped.run, 0, true), milliseconds: helped.milliseconds },
    },
    runs,
  };
};
