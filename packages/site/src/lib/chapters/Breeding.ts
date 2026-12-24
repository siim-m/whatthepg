import type * as Atlas from '@wyq/trace/Atlas';
import * as Schema from 'effect/Schema';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import type { Runner } from '#lib/run/Runner.ts';

/** From a thing in a box up to the galaxy it is in; each table points at the next. */
export const places = [
  { name: 'item', rows: 20_000 },
  { name: 'box', rows: 10_000 },
  { name: 'shelf', rows: 5000 },
  { name: 'room', rows: 2500 },
  { name: 'floor', rows: 1200 },
  { name: 'building', rows: 600 },
  { name: 'street', rows: 300 },
  { name: 'district', rows: 150 },
  { name: 'city', rows: 80 },
  { name: 'region', rows: 40 },
  { name: 'country', rows: 20 },
  { name: 'continent', rows: 7 },
  { name: 'planet', rows: 1 },
  { name: 'galaxy', rows: 1 },
] as const;

const createTable = (index: number): string => {
  const place = places[index];
  const next = places[index + 1];

  return [
    `CREATE TABLE ${place?.name} AS SELECT id, ${next === undefined ? '' : `1 + id % ${next.rows} AS ${next.name}_id, `}'${place?.name} ' || id AS name FROM generate_series(1, ${place?.rows}) AS id`,
    `ALTER TABLE ${place?.name} ADD PRIMARY KEY (id)`,
  ].join('; ');
};

export const session = {
  name: 'places',
  setup: [...places.map((_, index) => createTable(index)), 'VACUUM ANALYZE'],
};

/** Asks which place, `tables` steps up, holds item 42. */
export const sqlFor = (tables: number): string => {
  const used = places.slice(0, tables);

  const links = used
    .slice(0, -1)
    .map(({ name }, index) => `${name}.${used[index + 1]?.name}_id = ${used[index + 1]?.name}.id`);

  return [
    `SELECT ${used.at(-1)?.name}.name`,
    `FROM ${used.map(({ name }) => name).join(', ')}`,
    `WHERE ${['item.id = 42', ...links].join('\n  AND ')}`,
  ].join('\n');
};

export const Point = Schema.Struct({
  tables: Schema.Int,
  /** How many times the planner put two sets of tables together to price them. */
  pairs: Schema.Int,
  milliseconds: Schema.Finite,
  cost: Schema.Finite,
  isBred: Schema.Boolean,
});

export type Point = typeof Point.Type;

export const Facts = Schema.Struct({
  points: Schema.Array(Point),
  /** The first number of tables that Postgres doesn't search. */
  threshold: Schema.Int,
  /** The twelve-table plan's cost for a range of seeds, and when every order is searched. */
  seeds: Schema.Array(Schema.Struct({ seed: Schema.Finite, cost: Schema.Finite })),
  searchedCost: Schema.Finite,
});

export type Facts = typeof Facts.Type;

export const measureAt = async (
  atlas: Atlas.Atlas,
  runner: Runner,
  tables: number
): Promise<{ readonly point: Point; readonly run: Run.Run }> => {
  const sql = `EXPLAIN ${sqlFor(tables)}`;

  await runner.run(session, sql, { isRecorded: false });
  const plain = await runner.run(session, sql, { isRecorded: false });
  const run = await runner.run(session, sqlFor(tables));

  return {
    run,
    point: {
      tables,
      pairs: Look.callsOf(atlas, run.trace, 'make_join_rel'),
      milliseconds: plain.milliseconds,
      cost: run.plans[0]?.['Total Cost'] ?? 0,
      isBred: Look.callsOf(atlas, run.trace, 'geqo') > 0,
    },
  };
};

const planCost = async (runner: Runner, setting: string, tables: number): Promise<number> => {
  await runner.run(session, setting, { isRecorded: false });
  const run = await runner.run(session, sqlFor(tables), { isRecorded: false });

  return run.plans[0]?.['Total Cost'] ?? 0;
};

export const costOfSeed = (runner: Runner, seed: number, tables: number): Promise<number> =>
  planCost(runner, `SET geqo_seed = ${seed}`, tables);

const seedStep = 0.05;

const cutAfterChoosingHowToSearch = (atlas: Atlas.Atlas, run: Run.Run): Run.Run => {
  const { trace } = run;

  const chosen = ['geqo', 'standard_join_search'].flatMap((name) =>
    Look.framesOf(atlas, trace, name)
  );

  const at = trace.offsets[(trace.frames.start[Math.min(...chosen)] ?? 0) + 1];

  return Run.make(atlas, { ...run.parts, words: run.parts.words.slice(0, at) });
};

export const measure = async (
  atlas: Atlas.Atlas,
  runner: Runner
): Promise<{ readonly facts: Facts; readonly runs: ReadonlyArray<Run.Run> }> => {
  const measured: Array<Awaited<ReturnType<typeof measureAt>>> = [];

  for (let tables = 2; tables <= places.length; tables += 1) {
    measured.push(await measureAt(atlas, runner, tables));
  }

  const first = measured.findIndex(({ point }) => point.isBred);
  const threshold = measured[first]?.point.tables ?? 0;
  const seeds: Array<{ readonly seed: number; readonly cost: number }> = [];

  for (let step = 0; step <= 1 / seedStep; step += 1) {
    const seed = Number((step * seedStep).toFixed(2));

    seeds.push({ seed, cost: await costOfSeed(runner, seed, threshold) });
  }

  const searchedCost = await planCost(runner, 'SET geqo = off', threshold);

  return {
    facts: { points: measured.map(({ point }) => point), threshold, seeds, searchedCost },
    runs: measured
      .slice(first - 1, first + 1)
      .map(({ run }) => cutAfterChoosingHowToSearch(atlas, run)),
  };
};
