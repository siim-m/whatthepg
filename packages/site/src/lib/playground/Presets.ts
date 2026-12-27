import type { Queries } from './Trial.ts';

/** A line of Postgres where two runs part. */
export interface Fork {
  readonly functionName: string;
  readonly line: number;
}

export interface Preset extends Queries {
  readonly name: string;
  /** What to look for, in a few sentences. */
  readonly story: string;
  /** The fork it is about. */
  readonly fork: Fork;
}

const sortWith = (memory: string): string =>
  `SET work_mem = '${memory}';\n\nSELECT * FROM orders ORDER BY total`;

const updateAfter = (id: number): string =>
  `UPDATE orders SET total = total + 1 WHERE id = ${id};

UPDATE orders SET total = total + 1 WHERE id = 50000`;

const first: Preset = {
  name: 'Max bigint + 1',
  story:
    'The largest bigint, and the number after it. Neither order exists. An index says so for the first. For the second, Postgres reads the whole table.',
  a: 'SELECT * FROM orders\nWHERE id = 9223372036854775807',
  b: 'SELECT * FROM orders\nWHERE id = 9223372036854775808',
  fork: { functionName: 'pg_strtoint64_safe', line: 721 },
};

/** Forks that didn’t get a chapter. In each, A takes the direct road and B the detour. */
export const presets: readonly [Preset, ...ReadonlyArray<Preset>] = [
  first,
  {
    name: 'Almost index-only',
    story:
      'Somebody changes orders that have nothing to do with this customer, and the index alone is no longer enough.',
    a: 'SELECT count(*) FROM orders WHERE user_id = 1',
    b: "UPDATE orders SET status = 'returned'\nWHERE id % 120 = 0 AND user_id <> 1;\n\nSELECT count(*) FROM orders WHERE user_id = 1",
    fork: { functionName: 'IndexOnlyNext', line: 165 },
  },
  {
    name: '8 vs 9 IN values',
    story:
      'A repeats the last value of the list, which makes nine. No index covers total, so each row is checked against the list. From nine values on, Postgres does that with a hash table. With eight it goes through the list one by one.',
    a: 'SELECT count(*) FROM orders\nWHERE total IN (7.23, 19.99, 42.50, 99.95, 12.34, 55.55, 63.21, 150.01, 150.01)',
    b: 'SELECT count(*) FROM orders\nWHERE total IN (7.23, 19.99, 42.50, 99.95, 12.34, 55.55, 63.21, 150.01)',
    fork: { functionName: 'convert_saop_to_hashed_saop_walker', line: 2674 },
  },
  {
    name: '1 KB short of work_mem',
    story:
      'Just enough memory to sort the orders, and a kilobyte less. In B the last order is one too many, so Postgres writes all of them to disk and reads them back.',
    a: sortWith('7709kB'),
    b: sortWith('7708kB'),
    fork: { functionName: 'tuplesort_performsort', line: 1270 },
  },
  {
    name: 'Dead-branch CTE',
    story:
      'A second mention of the CTE, in a branch that can never return a row, makes Postgres read and copy the whole table to find one order.',
    a: 'WITH o AS (SELECT * FROM orders)\nSELECT * FROM o WHERE id = 42',
    b: 'WITH o AS (SELECT * FROM orders)\nSELECT * FROM o WHERE id = 42\nUNION ALL\nSELECT * FROM o WHERE false',
    fork: { functionName: 'SS_process_ctes', line: 962 },
  },
  {
    name: 'Four indexes or none',
    story:
      'Order 50000 is on a full page. Its first update, in B, moves it to another page and adds an entry to all four indexes. Its second, in A, finds room on that page and adds no entry to any index.',
    a: updateAfter(50_000),
    b: updateAfter(20_000),
    fork: { functionName: 'heap_update', line: 3865 },
  },
];

export const presetOf = ({ a, b }: Queries): Preset | undefined =>
  presets.find((preset) => preset.a === a && preset.b === b);
