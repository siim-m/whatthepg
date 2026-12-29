import * as Plan from '@whatthepg/trace/Plan';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { scans } from '#lib/run/Look.ts';
import { type Run, pages as pagesOf, rows } from '#lib/run/Run.ts';
import { middle } from '#lib/run/Runner.ts';
import * as Script from '#lib/run/Script.ts';
import type { Session } from '#lib/run/Session.ts';
import { variantOf, type Experiment, type Side } from './Experiments.ts';

export interface Result {
  readonly run: Run;
  readonly sql: string;
  readonly statements: number;
  readonly number: number;
  readonly side: Side;
  readonly timing?: { readonly ms: number; readonly samples: number };
}

export const snapshot = (run: Run, sql: string, side: Side): Result => ({
  run,
  sql,
  side,
  statements: sql.split(';').filter((s) => s.trim()).length,
  number: 0,
});

const scanTypes = new Set(['Index Scan', 'Seq Scan', 'Index Only Scan', 'Bitmap Heap Scan']);

export const workOf = (run: Run) => {
  const reads = scans(run);
  const one = reads.length === 1 ? reads[0] : undefined;

  const countable = reads.filter((scan) => scanTypes.has(scan['Node Type']));

  const checked =
    countable.length > 0 && countable.length === reads.length
      ? Math.round(
          countable.reduce(
            (sum, scan) =>
              sum +
              ((scan['Actual Rows'] ?? 0) +
                (scan['Rows Removed by Filter'] ?? 0) +
                (scan['Rows Removed by Index Recheck'] ?? 0)) *
                (scan['Actual Loops'] ?? 1),
            0
          )
        )
      : undefined;

  const scanLoops = reads.reduce((sum, scan) => sum + (scan['Actual Loops'] ?? 1), 0);

  const operation = one?.['Node Type'] ?? run.plans[0]?.['Node Type'];

  const names = new Map([
    ['orders_pkey', 'ID index'],
    ['orders_placed_at_idx', 'Date index'],
    ['orders_status_idx', 'Status index'],
    ['users_pkey', 'ID index'],
    ['orders_user_id_idx', 'Customer index'],
  ]);

  const index = one?.['Index Name'];

  const method = () => {
    if (index) return names.get(index) ?? index;

    if (operation === 'Seq Scan') return 'Table scan';

    return operation ?? run.reply.results.at(-1)?.tag ?? '—';
  };

  return {
    checked,
    scans: scanLoops,
    pages: pagesOf(run),
    method: method(),
    plan: run.plans.map(Plan.title).join(', '),
    returned: run.reply.results.at(-1)?.rowCount ?? 0,
  };
};

export const repeatedIds = (a: Result, b: Result) => {
  const ids = new Set(rows(a.run).map((row) => row[0]));

  return new Set(
    rows(b.run)
      .filter((row) => ids.has(row[0]))
      .map((row) => row[0])
  );
};

export const shop: Session = { name: 'debugger-playground', setup: [] };
export const empty: Session = { name: 'debugger-empty', setup: ['DROP TABLE orders, users'] };
export const trial: Session = { name: 'debugger-experiment', setup: [] };

export const canWarmPair = (scenario: Experiment, pair: readonly [string, string]) =>
  scenario.key !== 'sixth' &&
  scenario.key !== 'already' &&
  !!variantOf(scenario.key, 0, pair[0]) &&
  !!variantOf(scenario.key, 1, pair[1]);

interface Request {
  readonly session: Session;
  readonly scenario: Experiment;
  readonly side: Side;
  readonly sql: string;
  readonly number: number;
  readonly allowWarmup: boolean;
  readonly stage: (text: string) => void;
  readonly isStopped: () => boolean;
}

const isExecute = (sql: string) => /^\s*EXECUTE\b/iu.test(sql);

export const runSQL = async (
  lab: Pick<Lab, 'run' | 'split' | 'reset'>,
  { session, scenario, side, sql, number, allowWarmup, stage, isStopped }: Request
): Promise<Result> => {
  const fixed = !!variantOf(scenario.key, side, sql);
  const fresh = scenario.key !== 'sql';

  const check = () => {
    if (isStopped()) throw new Error('Stopped.');
  };

  if (fresh) await lab.reset(session);
  check();
  const statements = await lab.split(session, sql);
  const last = statements.at(-1);

  if (!last) throw new Script.NothingToRun();

  const result = (run: Run): Result => ({
    run,
    side,
    number,
    sql,
    statements: statements.length,
  });

  const setup = async () => {
    for (const statement of statements.slice(0, -1)) {
      check();
      const prior = await lab.run(session, statement.sql, { isRecorded: false });

      if (prior.reply.error) return prior;
    }

    return undefined;
  };

  const failed = await setup();

  if (failed) return result(failed);
  check();

  // WARNING: the plan counter is part of prepared-statement experiments. Timing and tracing need independent identical histories.
  if (fresh && isExecute(last.sql)) {
    stage('Timing the last execution');
    const timed = await lab.run(session, last.sql, { isRecorded: false });

    if (timed.reply.error) return result(timed);
    check();
    await lab.reset(session);
    const error = await setup();

    if (error) return result(error);
    check();
    stage('Recording the same execution');
    const recorded = await lab.run(session, last.sql);

    return { ...result(recorded), timing: { ms: timed.milliseconds, samples: 1 } };
  }

  // WARNING: Edited scripts in Compare mode are disposable. In Scratchpad mode run each statement only once.
  if (fresh && Script.canWarmUp(last)) {
    stage('Measuring without the recorder');
    const warm = fixed && allowWarmup;
    const first = await lab.run(session, last.sql, { isRecorded: false });

    if (first.reply.error) return result(first);
    let times = [first.milliseconds];

    if (warm && first.milliseconds < 250) {
      const sampled = [];

      for (let i = 0; i < 3; i += 1) {
        check();

        const unrecorded = await lab.run(session, last.sql, {
          isRecorded: false,
          warmUps: i === 0 ? 1 : 0,
        });

        if (unrecorded.reply.error) return result(unrecorded);
        sampled.push(unrecorded.milliseconds);
      }

      times = sampled;
    } else if (!warm) {
      check();
      await lab.reset(session);
      const error = await setup();

      if (error) return result(error);
    }

    check();
    stage('Recording the query');
    const trace = await lab.run(session, last.sql);

    return { ...result(trace), timing: { ms: middle(times), samples: times.length } };
  }

  stage('Running and recording');

  return result(await lab.run(session, last.sql));
};
