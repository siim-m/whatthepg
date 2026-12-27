import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import * as Run from '#lib/run/Run.ts';
import { middle, type Runner, runWarm } from '#lib/run/Runner.ts';
import { rowsRead } from './RowsRead.ts';

export const session = { name: 'limit', setup: [] };

const cutoff = '2025-09-08';

export const maxLimit = 80;

/** The query without its LIMIT. */
export const sql = `SELECT * FROM orders WHERE placed_at >= '${cutoff}' ORDER BY id`;

export const sqlFor = (limit: number): string => `${sql} LIMIT ${limit}`;

/** What the planner thought each plan would cost at one LIMIT, and what running the query took. */
export const Point = Schema.Struct({
  limit: Schema.Int,
  walk: Schema.Finite,
  sort: Schema.Finite,
  milliseconds: Schema.Finite,
  /** Orders that were read to find the ones asked for. */
  rowsRead: Schema.Int,
});

export type Point = typeof Point.Type;

export const Facts = Schema.Struct({
  points: Schema.Array(Point),
  /** The largest LIMIT that still gets the slow plan. */
  lastSlow: Schema.Int,
  orders: Schema.Int,
  matches: Schema.Int,
  firstMatch: Schema.Int,
});

export type Facts = typeof Facts.Type;

const timingsWhenBuilt = 9;

/** Asks the planner about one LIMIT, then runs the query. */
export const measureAt = async (
  atlas: Atlas.Atlas,
  runner: Runner,
  limit: number,
  tries = 1
): Promise<Point> => {
  const run = await runner.run(session, `EXPLAIN ${sqlFor(limit)}`);
  const offers = Run.paths(atlas, run).filter(({ target }) => target === 'UPPERREL_FINAL');
  const totals = offers.toSorted((one, other) => one.startup - other.startup);

  const runs: Array<Run.Run> = [];

  while (runs.length < tries) {
    runs.push(await runner.run(session, sqlFor(limit), { isRecorded: false }));
  }

  return {
    limit,
    walk: totals[0]?.total ?? 0,
    sort: totals.at(-1)?.total ?? 0,
    milliseconds: middle(runs.map(({ milliseconds }) => milliseconds)),
    rowsRead: Math.max(...runs.map(rowsRead)),
  };
};

/** SYNC: STD_FUZZ_FACTOR in Postgres' pathnode.c, the slack that lets a plan which starts sooner win. */
export const fuzz = 1.01;

export const isSlow = ({ walk, sort }: Pick<Point, 'walk' | 'sort'>): boolean =>
  walk <= sort * fuzz;

export const measure = async (atlas: Atlas.Atlas, runner: Runner): Promise<Facts> => {
  const points: Array<Point> = [];

  for (let limit = 1; limit <= maxLimit; limit += 1) {
    points.push(await measureAt(atlas, runner, limit, timingsWhenBuilt));
  }

  const counted = await runner.run(
    session,
    `SELECT (SELECT count(*) FROM orders), count(*), min(id) FROM orders WHERE placed_at >= '${cutoff}'`,
    { isRecorded: false }
  );

  const [orders, matches, firstMatch] = (Run.rows(counted)[0] ?? []).map(Number);

  return {
    points,
    lastSlow: points.findLast(isSlow)?.limit ?? 0,
    orders: orders ?? 0,
    matches: matches ?? 0,
    firstMatch: firstMatch ?? 0,
  };
};

export const record = async (
  runner: Runner,
  { lastSlow }: Facts
): Promise<ReadonlyArray<Run.Run>> => [
  await runWarm(runner, session, sqlFor(lastSlow + 1)),
  await runWarm(runner, session, sqlFor(lastSlow)),
];
