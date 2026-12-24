import * as Schema from 'effect/Schema';
import * as Run from '#lib/run/Run.ts';
import { type Runner, runWarm } from '#lib/run/Runner.ts';

export const session = { name: 'pages', setup: [] };

export const pageSize = 10;

export type Order = 'country' | 'country, id';

export const sqlFor = (page: number, order: Order): string =>
  `SELECT id, name, country FROM users ORDER BY ${order} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;

export const Person = Schema.Tuple([Schema.Int, Schema.String, Schema.String]);

/** A row of the list. */
export type Person = typeof Person.Type;

/** What going through every page of the table gave. */
export const Facts = Schema.Struct({
  /** Everyone, in the order of `country, id`. */
  people: Schema.Array(Person),
  /** The ids on every page when sorted by country alone. */
  byCountry: Schema.Array(Schema.Array(Schema.Int)),
});

export type Facts = typeof Facts.Type;

/** Asks for one page. */
export const ask = async (
  runner: Runner,
  page: number,
  order: Order
): Promise<ReadonlyArray<Person>> => {
  const run = await runner.run(session, sqlFor(page, order), { isRecorded: false });

  if (run.reply.error !== undefined) throw new Error(run.reply.error.message);

  return Run.rows(run).map(([id, name, country]) => [Number(id), name ?? '', country ?? '']);
};

const askForAll = async (
  runner: Runner,
  order: Order,
  pageCount: number
): Promise<ReadonlyArray<ReadonlyArray<Person>>> => {
  const pages: Array<ReadonlyArray<Person>> = [];

  for (let page = 1; page <= pageCount; page += 1) pages.push(await ask(runner, page, order));

  return pages;
};

export const measure = async (runner: Runner): Promise<Facts> => {
  const counted = await runner.run(session, 'SELECT count(*) FROM users', { isRecorded: false });
  const pageCount = Number(Run.rows(counted)[0]?.[0]) / pageSize;
  const byCountry = await askForAll(runner, 'country', pageCount);
  const byCountryAndId = await askForAll(runner, 'country, id', pageCount);

  return {
    people: byCountryAndId.flat(),
    byCountry: byCountry.map((page) => page.map(([id]) => id)),
  };
};

export const record = async (runner: Runner): Promise<ReadonlyArray<Run.Run>> => [
  await runWarm(runner, session, sqlFor(1, 'country')),
  await runWarm(runner, session, sqlFor(2, 'country')),
];
