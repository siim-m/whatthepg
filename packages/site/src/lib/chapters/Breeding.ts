import type * as Atlas from '@whatthepg/trace/Atlas';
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

/** What breeding came to for a range of seeds, next to a full search for the same query. */
export const Litter = Schema.Struct({
  tables: Schema.Int,
  plans: Schema.Array(Schema.Struct({ seed: Schema.Finite, cost: Schema.Finite })),
  searched: Schema.Struct({ pairs: Schema.Int, cost: Schema.Finite }),
});

export type Litter = typeof Litter.Type;

export const Facts = Schema.Struct({
  points: Schema.Array(Point),
  /** The first number of tables that Postgres doesn't search. */
  threshold: Schema.Int,
  litters: Schema.Array(Litter),
  /** Planning a join of that many tables that all meet on one key, both ways. */
  star: Schema.Struct({ searched: Schema.Finite, bred: Schema.Finite }),
});

export type Facts = typeof Facts.Type;

const costOf = (run: Run.Run): number => run.plans.at(-1)?.['Total Cost'] ?? 0;

const planningTime = async (runner: Runner, sql: string, tries: number): Promise<number> => {
  const times: Array<number> = [];

  while (times.length < tries) {
    const run = await runner.run(session, sql, { isRecorded: false });
    const [, time] = /Planning Time: ([\d.]+) ms/u.exec(Run.rows(run).flat().join('\n')) ?? [];

    times.push(Number(time));
  }

  return Math.min(...times);
};

export const measureAt = async (
  atlas: Atlas.Atlas,
  runner: Runner,
  tables: number
): Promise<{ readonly point: Point; readonly run: Run.Run }> => {
  const sql = sqlFor(tables);
  const milliseconds = await planningTime(runner, `EXPLAIN (SUMMARY) ${sql}`, 4);
  const run = await runner.run(session, sql);

  return {
    run,
    point: {
      tables,
      pairs: Look.callsOf(atlas, run.trace, 'make_join_rel'),
      milliseconds,
      cost: costOf(run),
      isBred: Look.callsOf(atlas, run.trace, 'geqo') > 0,
    },
  };
};

// WARNING: with SET the lab would take it for a change to repeat, and later queries would see it.
const withSetting = (name: string, value: number | string, sql: string): string =>
  `SELECT set_config('${name}', '${value}', true); ${sql}`;

export const costOfSeed = async (runner: Runner, seed: number, tables: number): Promise<number> =>
  costOf(
    await runner.run(session, withSetting('geqo_seed', seed, sqlFor(tables)), {
      isRecorded: false,
    })
  );

const seedStep = 0.05;

const breed = async (atlas: Atlas.Atlas, runner: Runner, tables: number): Promise<Litter> => {
  const plans: Array<Litter['plans'][number]> = [];

  for (let step = 0; step <= 1 / seedStep; step += 1) {
    const seed = Number((step * seedStep).toFixed(2));

    plans.push({ seed, cost: await costOfSeed(runner, seed, tables) });
  }

  const searched = await runner.run(session, withSetting('geqo', 'off', sqlFor(tables)));

  return {
    tables,
    plans,
    searched: {
      pairs: Look.callsOf(atlas, searched.trace, 'make_join_rel'),
      cost: costOf(searched),
    },
  };
};

const starOf = (tables: number): string => {
  const [first, ...others] = places.slice(0, tables).map(({ name }) => name);

  return `EXPLAIN (SUMMARY) SELECT count(*) FROM ${[first, ...others].join(', ')} WHERE ${others
    .map((name) => `${first}.id = ${name}.id`)
    .join(' AND ')}`;
};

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

  const points = measured.map(({ point }) => point);
  const first = points.findIndex(({ isBred }) => isBred);
  const threshold = points[first]?.tables ?? 0;
  const litters: Array<Litter> = [];

  for (const { tables } of points.slice(first)) {
    litters.push(await breed(atlas, runner, tables));
  }

  const star = starOf(threshold);

  return {
    facts: {
      points,
      threshold,
      litters,
      star: {
        searched: await planningTime(runner, withSetting('geqo', 'off', star), 3),
        bred: await planningTime(runner, star, 3),
      },
    },
    runs: measured
      .slice(first - 1, first + 1)
      .map(({ run }) => cutAfterChoosingHowToSearch(atlas, run)),
  };
};
