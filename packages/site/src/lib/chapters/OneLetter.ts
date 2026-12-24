import * as Schema from 'effect/Schema';
import * as Run from '#lib/run/Run.ts';
import { type Runner, runWarm } from '#lib/run/Runner.ts';

export const Content = Schema.Literals(['repeated', 'random']);

export type Content = typeof Content.Type;

export const maxLength = 4000;

const noteCount = 1000;

export const session = {
  name: 'letters',
  setup: [
    'CREATE TABLE notes (id integer, body text)',
    'CREATE TABLE one_note (id integer, body text)',
    `CREATE TABLE noise AS SELECT i AS id, (SELECT string_agg(md5(i::text || ' ' || g::text), '' ORDER BY g) FROM generate_series(1, 126) AS g) AS body FROM generate_series(1, ${noteCount}) AS i`,
  ],
};

export const sqlFor = (length: number, content: Content): string =>
  content === 'repeated'
    ? `INSERT INTO notes SELECT i, repeat('x', ${length}) FROM generate_series(1, ${noteCount}) AS i`
    : `INSERT INTO notes SELECT id, left(body, ${length}) FROM noise`;

export const Point = Schema.Struct({
  length: Schema.Int,
  content: Content,
  /** Pages of the table itself, and of the side table for long values. */
  pages: Schema.Int,
  sidePages: Schema.Int,
  /** Rows on the table's first page. */
  rowsPerPage: Schema.Int,
});

export type Point = typeof Point.Type;

const measureSql = `SELECT
  pg_relation_size('notes') / 8192,
  (SELECT pg_relation_size(reltoastrelid) / 8192 FROM pg_class WHERE relname = 'notes'),
  (SELECT count(*) FROM notes WHERE ctid < '(1,0)')`;

/** Fills the table with a thousand notes of one length and sees how many pages they take. */
export const measureAt = async (
  runner: Runner,
  length: number,
  content: Content
): Promise<Point> => {
  await runner.run(session, 'TRUNCATE notes', { isRecorded: false });
  await runner.run(session, sqlFor(length, content), { isRecorded: false });
  const sized = await runner.run(session, measureSql, { isRecorded: false });
  const [pages, sidePages, rowsPerPage] = (Run.rows(sized)[0] ?? []).map(Number);

  return {
    length,
    content,
    pages: pages ?? 0,
    sidePages: sidePages ?? 0,
    rowsPerPage: rowsPerPage ?? 0,
  };
};

export const Facts = Schema.Struct({
  points: Schema.Array(Point),
  /** The longest repeated text that is stored as it is. */
  lastWhole: Schema.Int,
});

export type Facts = typeof Facts.Type;

const coarseStep = 100;

const cliff = { from: 1980, to: 2020 };

const lengths = [
  1,
  ...Array.from({ length: maxLength / coarseStep }, (_, index) => (index + 1) * coarseStep),
  ...Array.from({ length: cliff.to - cliff.from + 1 }, (_, index) => cliff.from + index),
];

export const measure = async (runner: Runner): Promise<Facts> => {
  const points: Array<Point> = [];

  for (const length of [...new Set(lengths)].toSorted((one, other) => one - other)) {
    for (const content of ['repeated', 'random'] as const) {
      points.push(await measureAt(runner, length, content));
    }
  }

  const repeated = points.filter(({ content }) => content === 'repeated');

  const fall = repeated.findIndex(
    ({ pages }, index) => pages < (repeated[index - 1]?.pages ?? 0) / 2
  );

  return { points, lastWhole: repeated[fall - 1]?.length ?? 0 };
};

export const insertOne = (length: number): string =>
  `INSERT INTO one_note VALUES (1, repeat('x', ${length}))`;

export const record = async (
  runner: Runner,
  { lastWhole }: Facts
): Promise<ReadonlyArray<Run.Run>> => [
  await runWarm(runner, session, insertOne(lastWhole + 1)),
  await runWarm(runner, session, insertOne(lastWhole)),
];
