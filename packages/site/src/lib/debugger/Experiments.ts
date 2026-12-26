import { maxLimit, sqlFor as limit } from '#lib/chapters/LimitCliff.ts';
import * as Lookup from '#lib/chapters/Lookup.ts';
import { sqlFor as list } from '#lib/chapters/NextPage.ts';
import * as Prepared from '#lib/chapters/SixthRun.ts';
import type { Run } from '#lib/run/Run.ts';

export type Side = 0 | 1;

export type Pair<A> = readonly [A, A];

const putOnLines = (sql: string) =>
  sql.replace(' WHERE', '\nWHERE').replace(' ORDER BY', '\nORDER BY').replace(' LIMIT', '\nLIMIT') +
  ';';

const byId = (sql: string) => sql.replace(' FROM', '\nFROM').replace(' WHERE', '\nWHERE') + ';';

export const pageSql = (side: Side, stable: boolean) =>
  putOnLines(list(side + 1, stable ? 'country, id' : 'country')).replace(' FROM', '\nFROM');

const executions = (n: number) =>
  Prepared.prepareSql.replace(' AS SELECT', ' AS\nSELECT').replace(' ORDER BY', '\nORDER BY') +
  ';' +
  '\n' +
  Array.from({ length: n }, () => Prepared.sql + ';').join('\n');

export interface Experiment {
  readonly key: 'lookup' | 'limit' | 'pages' | 'sixth';
  readonly name: string;
  readonly question: string;
  readonly labels: Pair<string>;
  readonly sql: Pair<string>;
}

export const experiments = [
  {
    key: 'lookup',
    name: '42 vs 42.0',
    question: 'Does a decimal point change how Postgres finds an order?',
    labels: ['42', '42.0'],
    sql: [byId(Lookup.sql), byId(Lookup.decimalSql)],
  },
  {
    key: 'limit',
    name: 'LIMIT 33 vs 34',
    question: 'Can asking for one more row make a query faster?',
    labels: ['LIMIT 33', 'LIMIT 34'],
    sql: [putOnLines(limit(33)), putOnLines(limit(34))],
  },
  {
    key: 'pages',
    name: 'Page 1 vs 2',
    question: 'Why do the same people turn up on both pages?',
    labels: ['Page 1', 'Page 2'],
    sql: [pageSql(0, false), pageSql(1, false)],
  },
  {
    key: 'sixth',
    name: 'The sixth run',
    question: 'What changes the sixth time your app runs the same query?',
    labels: ['5th run', '6th run'],
    sql: [executions(5), executions(6)],
  },
] as const satisfies readonly Experiment[];

export const sandbox = {
  key: 'sql',
  name: 'Your SQL',
  question: 'Your SQL',
  labels: ['Query A', 'Query B'],
  sql: [
    'SELECT * FROM orders\nORDER BY total DESC\nLIMIT 10;',
    'SELECT * FROM orders\nORDER BY id DESC\nLIMIT 10;',
  ],
} as const;

export const options = [...experiments, sandbox] as const;

export type Scenario = Experiment | typeof sandbox;

export type Name = Scenario['key'];

export const emptySQL: Pair<string> = [
  "CREATE TABLE notes (id int PRIMARY KEY, title text);\nINSERT INTO notes VALUES (1, 'Hello'), (2, 'Postgres');\nSELECT * FROM notes;",
  'SELECT * FROM notes WHERE id = 2;',
];

const compact = (sql: string) => sql.trim().replace(/;$/u, '').replace(/\s+/gu, ' ').trim();

export type Variant =
  | {
      readonly kind: 'lookup';
      readonly literal: string;
      readonly decimal: boolean;
      readonly label: string;
    }
  | { readonly kind: 'limit'; readonly limit: number; readonly label: string }
  | { readonly kind: 'pages'; readonly stable: boolean; readonly label: string }
  | { readonly kind: 'sixth'; readonly label: string };

/** Only extend a walkthrough to SQL with the same shape, in an unchanged sample database. */
export const variantOf = (key: Name, side: Side, sql: string): Variant | undefined => {
  if (key === 'sql') return undefined;
  const query = compact(sql);

  if (key === 'lookup') {
    const literal = /^SELECT \* FROM orders WHERE id\s*=\s*([1-9]\d{0,5}(?:\.0{1,4})?)$/iu.exec(
      query
    )?.[1];

    if (!literal || Number(literal) > 100000) return undefined;

    return { kind: key, literal, decimal: literal.includes('.'), label: literal };
  }

  if (key === 'limit') {
    const n = Number(/\bLIMIT (\d{1,3})$/iu.exec(query)?.[1]);

    if (n >= 1 && n <= maxLimit && query.toUpperCase() === limit(n).toUpperCase())
      return { kind: key, limit: n, label: 'LIMIT ' + n };
  }

  if (key === 'pages') {
    for (const stable of [true, false]) {
      if (
        query.replace(/,\s*/gu, ', ').toUpperCase() === compact(pageSql(side, stable)).toUpperCase()
      )
        return { kind: key, stable, label: 'Page ' + (side + 1) };
    }
  }

  if (key === 'sixth' && query === compact(executions(5 + side)))
    return { kind: key, label: experiments[3].labels[side] };

  return undefined;
};

export const matchesExample = (scenario: Scenario, side: Side, sql: string) =>
  scenario.key !== 'sql' &&
  scenario.sql[side].replace(/\s+/gu, ' ').trim() === sql.replace(/\s+/gu, ' ').trim();

/** The old article recorded the date-index plan first, at LIMIT 34. Match on the query itself. */
export const savedRun = (scenario: Experiment, side: Side, runs: readonly Run[]) => {
  const found =
    scenario.key === 'sixth'
      ? runs[side]
      : runs.find((r) => matchesExample(scenario, side, r.sql + ';'));

  if (!found)
    throw new Error('The saved query is missing. Run the SQL here to make a new recording.');

  return found;
};
