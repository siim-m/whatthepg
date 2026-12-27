import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import type { Runner } from '#lib/run/Runner.ts';

export const user = 10_000;

export const updateSql = `UPDATE users SET city = 'Boston' WHERE id = ${user}`;

export const selectSql = `SELECT * FROM users WHERE id = ${user}`;

// WARNING: here a SELECT changes the page, so a new server has to repeat those too.
export const session = {
  name: 'trash',
  setup: [selectSql, selectSql],
  remembersReads: true,
};

const blockSql = `SELECT (ctid::text::point)[0]::int FROM users WHERE id = ${user}`;

/** Reads the 8 kB page that holds the user, byte for byte as Postgres keeps it. */
export const readPage = async (runner: Runner, block: number): Promise<string> => {
  const run = await runner.run(session, `SELECT encode(get_raw_page('users', ${block}), 'hex')`, {
    isRecorded: false,
  });

  return Run.rows(run)[0]?.[0] ?? '';
};

export const readBlock = async (runner: Runner): Promise<number> =>
  Number(Run.rows(await runner.run(session, blockSql, { isRecorded: false }))[0]?.[0]);

export const Step = Schema.Struct({
  kind: Schema.Literals(['Start', 'Update', 'Select']),
  /** How many updates came before, since the start. */
  updates: Schema.Int,
  page: Schema.String,
  /** Free bytes that Postgres saw on the page and the limit it compared them with. */
  free: Schema.optional(Schema.Int),
  limit: Schema.optional(Schema.Int),
  /** Versions of the row that Postgres looked at to find the live one. */
  versions: Schema.optional(Schema.Int),
});

export type Step = typeof Step.Type;

export const Facts = Schema.Struct({ block: Schema.Int, steps: Schema.Array(Step) });

export type Facts = typeof Facts.Type;

/** Below this many free bytes, a tenth of the page, reading it also cleans it. */
export const tenthOfPage = 819;

/** What a recorded SELECT did to the page besides reading it. */
export const effectOf = (
  atlas: Atlas.Atlas,
  run: Run.Run
): Pick<Step, 'free' | 'limit' | 'versions'> => {
  const compared = Look.comparisonsIn(atlas, run.trace, 'heap_page_prune_opt').find(
    ([, right]) => right === tenthOfPage
  );

  return {
    free: compared?.[0],
    limit: compared?.[1],
    versions: Look.callsOf(atlas, run.trace, 'HeapTupleSatisfiesMVCC'),
  };
};

export const recordedUpdates = 25;

/** Updates one user over and over, then reads them once, keeping the page after every step. */
export const measure = async (
  atlas: Atlas.Atlas,
  runner: Runner
): Promise<{ readonly facts: Facts; readonly runs: ReadonlyArray<Run.Run> }> => {
  const block = await readBlock(runner);
  const steps: Array<Step> = [{ kind: 'Start', updates: 0, page: await readPage(runner, block) }];
  const selects: Array<Run.Run> = [];

  for (let updates = 1; updates <= recordedUpdates; updates += 1) {
    await runner.run(session, updateSql, { isRecorded: false });
    steps.push({ kind: 'Update', updates, page: await readPage(runner, block) });
    const select = await runner.run(session, selectSql);

    selects.push(select);
    steps.push({
      kind: 'Select',
      updates,
      page: await readPage(runner, block),
      ...effectOf(atlas, select),
    });
  }

  return { facts: { block, steps }, runs: selects.slice(-2) };
};
