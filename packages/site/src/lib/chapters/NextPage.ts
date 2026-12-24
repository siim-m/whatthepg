import * as Schema from 'effect/Schema';
import * as Run from '#lib/run/Run.ts';
import { type Runner, runWarm } from '#lib/run/Runner.ts';

export const session = { name: 'pages', setup: [] };

export const pageSize = 10;

export type Order = 'country' | 'country, id';

export const sqlFor = (page: number, order: Order): string =>
  `SELECT id, name, country FROM users ORDER BY ${order} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;

const rowPages = 12;

/** What clicking through every page of the table gave, for one ORDER BY. */
export const Walk = Schema.Struct({
  /** The first few pages with their rows. */
  shown: Schema.Array(Schema.Array(Schema.Array(Schema.String))),
  /** The ids on every page, in order. */
  pages: Schema.Array(Schema.Array(Schema.Int)),
});

export type Walk = typeof Walk.Type;

export const Facts = Schema.Struct({ users: Schema.Int, country: Walk, countryAndId: Walk });

export type Facts = typeof Facts.Type;

export const rowsOf = (run: Run.Run): ReadonlyArray<ReadonlyArray<string>> =>
  Run.rows(run).map((row) => row.map((cell) => cell ?? ''));

const walk = async (runner: Runner, order: Order, pageCount: number): Promise<Walk> => {
  const shown: Array<ReadonlyArray<ReadonlyArray<string>>> = [];
  const pages: Array<ReadonlyArray<number>> = [];

  for (let page = 1; page <= pageCount; page += 1) {
    const rows = rowsOf(await runner.run(session, sqlFor(page, order), { isRecorded: false }));

    pages.push(rows.map(([id]) => Number(id)));

    if (page <= rowPages) shown.push(rows);
  }

  return { shown, pages };
};

export const measure = async (runner: Runner): Promise<Facts> => {
  const counted = await runner.run(session, 'SELECT count(*) FROM users', { isRecorded: false });
  const users = Number(Run.rows(counted)[0]?.[0]);

  return {
    users,
    country: await walk(runner, 'country', users / pageSize),
    countryAndId: await walk(runner, 'country, id', users / pageSize),
  };
};

export const record = async (runner: Runner): Promise<ReadonlyArray<Run.Run>> => [
  await runWarm(runner, session, sqlFor(1, 'country')),
  await runWarm(runner, session, sqlFor(2, 'country')),
];
