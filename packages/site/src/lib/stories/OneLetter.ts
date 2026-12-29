import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import { type Runner, runWarm } from '#lib/run/Runner.ts';

export const Content = Schema.Literals(['repeated', 'random']);

export type Content = typeof Content.Type;

export const maxLength = 4000;

export const noteCount = 1000;

// WARNING: inside functions these don't count as changes that a new server has to repeat, and each fill starts over anyway.
const fillWith = (name: string, select: string): string =>
  `CREATE FUNCTION ${name}(length integer) RETURNS void LANGUAGE sql AS $$ TRUNCATE notes; INSERT INTO notes ${select} $$`;

/** Each random note is another piece of one long run of random letters. */
export const session = {
  name: 'letters',
  setup: [
    'CREATE TABLE notes (id integer, body text)',
    'CREATE TABLE one_note (id integer, body text)',
    'SELECT setseed(0.42)',
    `CREATE TABLE noise AS SELECT string_agg(chr(97 + floor(26 * random())::integer), '') AS letters FROM generate_series(1, ${maxLength + noteCount})`,
    fillWith(
      'fill_with_x',
      `SELECT i, repeat('x', length) FROM generate_series(1, ${noteCount}) AS i`
    ),
    fillWith(
      'fill_with_noise',
      `SELECT i, substr(letters, i, length) FROM noise, generate_series(1, ${noteCount}) AS i`
    ),
  ],
};

const fill = { repeated: 'fill_with_x', random: 'fill_with_noise' } as const;

export const Point = Schema.Struct({
  length: Schema.Int,
  content: Content,
  /** Bytes in one row, as Postgres compared them with the limit. */
  rowBytes: Schema.Int,
  /** Bytes that one text takes where it is stored. */
  storedBytes: Schema.Int,
  /** Pages of the table itself, and of the side table for long values. */
  pages: Schema.Int,
  sidePages: Schema.Int,
  /** Rows on the table's first page. */
  rowsPerPage: Schema.Int,
});

export type Point = typeof Point.Type;

// SYNC: TOAST_TUPLE_THRESHOLD in Postgres' heaptoast.h, for 8 kB pages.
export const threshold = 2032;

const measureSql = `SELECT
  pg_relation_size('notes') / 8192,
  (SELECT pg_relation_size(reltoastrelid) / 8192 FROM pg_class WHERE relname = 'notes'),
  (SELECT count(*) FROM notes WHERE ctid < '(1,0)'),
  (SELECT max(pg_column_size(body)) FROM notes)`;

/** Fills the table with a thousand notes of one length and sees how much room they take. */
export const measureAt = async (
  atlas: Atlas.Atlas,
  runner: Runner,
  length: number,
  content: Content
): Promise<Point> => {
  const run = await runner.run(session, `SELECT ${fill[content]}(${length}); ${measureSql}`);
  const [pages, sidePages, rowsPerPage, storedBytes] = (Run.rows(run)[0] ?? []).map(Number);

  const compared = Look.comparisonsIn(atlas, run.trace, 'heap_prepare_insert').find(
    ([, limit]) => limit === threshold
  );

  return {
    length,
    content,
    rowBytes: compared?.[0] ?? 0,
    storedBytes: storedBytes ?? 0,
    pages: pages ?? 0,
    sidePages: sidePages ?? 0,
    rowsPerPage: rowsPerPage ?? 0,
  };
};

export const Facts = Schema.Struct({
  points: Schema.Array(Point),
  /** The longest repeated text that is stored as it is. */
  lastWhole: Schema.Int,
  /** How often a search through random letters visits a page, at that length and with one letter more. */
  pageVisits: Schema.Struct({ before: Schema.Int, after: Schema.Int }),
});

export type Facts = typeof Facts.Type;

const visitsToSearch = async (runner: Runner, length: number): Promise<number> => {
  await runner.run(session, `SELECT ${fill.random}(${length})`, { isRecorded: false });

  return Run.pages(
    await runner.run(session, "SELECT count(*) FROM notes WHERE body LIKE '%postgres%'", {
      isRecorded: false,
      warmUps: 1,
    })
  );
};

const coarseStep = 100;

const cliff = { from: 1980, to: 2020 };

const lengths = [
  1,
  ...Array.from({ length: maxLength / coarseStep }, (_, index) => (index + 1) * coarseStep),
  ...Array.from({ length: cliff.to - cliff.from + 1 }, (_, index) => cliff.from + index),
];

export const measure = async (atlas: Atlas.Atlas, runner: Runner): Promise<Facts> => {
  const points: Array<Point> = [];

  for (const length of [...new Set(lengths)].toSorted((one, other) => one - other)) {
    for (const content of ['repeated', 'random'] as const) {
      points.push(await measureAt(atlas, runner, length, content));
    }
  }

  const repeated = points.filter(({ content }) => content === 'repeated');

  const fall = repeated.findIndex(
    ({ pages }, index) => pages < (repeated[index - 1]?.pages ?? 0) / 2
  );

  const lastWhole = repeated[fall - 1]?.length ?? 0;

  return {
    points,
    lastWhole,
    pageVisits: {
      before: await visitsToSearch(runner, lastWhole),
      after: await visitsToSearch(runner, lastWhole + 1),
    },
  };
};

export const insertOne = (length: number): string =>
  `INSERT INTO one_note VALUES (1, repeat('x', ${length}))`;

export const record = async (
  runner: Runner,
  { lastWhole }: Facts
): Promise<ReadonlyArray<Run.Run>> => [
  await runWarm(runner, session, insertOne(lastWhole)),
  await runWarm(runner, session, insertOne(lastWhole + 1)),
];
