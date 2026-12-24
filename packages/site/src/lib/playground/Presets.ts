export interface Preset {
  readonly name: string;
  /** What to look for, in a sentence. */
  readonly story: string;
  readonly a: string;
  readonly b: string;
}

const lookups = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  .map((alias) => `  JOIN tags ${alias} ON ${alias}.id = 1 + orders.id % 5`)
  .join('\n');

const makeTags = `CREATE TABLE tags AS SELECT generate_series(1, 5) AS id;
CREATE UNIQUE INDEX ON users (email);
ANALYZE tags, users;`;

const nineTables = (joins: string): string => `${makeTags}

SELECT orders.id
FROM orders
${joins}
WHERE users.email = 'ada.lovelace4200@example.com'`;

const joinUsers = '  JOIN users ON users.id = orders.user_id';

/** Forks that didn’t get a chapter. In each, A takes the direct road and B the detour. */
export const presets: ReadonlyArray<Preset> = [
  {
    name: 'One too big',
    story:
      'The largest number that fits in 64 bits, and the one after it. Neither order exists, but one of them takes the whole table to rule out.',
    a: 'SELECT * FROM orders WHERE id = 9223372036854775807',
    b: 'SELECT * FROM orders WHERE id = 9223372036854775808',
  },
  {
    name: 'The ninth value',
    story:
      'The same list, with its last value repeated. At nine values Postgres builds a hash table instead of comparing one by one.',
    a: 'SELECT count(*) FROM orders\nWHERE total IN (7.23, 19.99, 42.50, 99.95, 12.34, 55.55, 63.21, 150.01, 150.01)',
    b: 'SELECT count(*) FROM orders\nWHERE total IN (7.23, 19.99, 42.50, 99.95, 12.34, 55.55, 63.21, 150.01)',
  },
  {
    name: 'Mention it twice',
    story:
      'A second mention of the CTE, in a branch that can never return a row, makes Postgres copy the whole table first.',
    a: 'WITH o AS (SELECT * FROM orders)\nSELECT * FROM o WHERE id = 42',
    b: 'WITH o AS (SELECT * FROM orders)\nSELECT * FROM o WHERE id = 42\nUNION ALL\nSELECT * FROM o WHERE false',
  },
  {
    name: 'The ninth table',
    story:
      'The order of your JOINs doesn’t matter, until there are nine tables. Then the last one is left out of the planning.',
    a: nineTables(`${joinUsers}\n${lookups}`),
    b: nineTables(`${lookups}\n${joinUsers}`),
  },
  {
    name: 'An index-only scan that reads the table',
    story:
      'Somebody changes orders that have nothing to do with this customer, and the index alone is no longer enough.',
    a: 'SELECT count(*) FROM orders WHERE user_id = 1',
    b: "UPDATE orders SET status = 'returned'\nWHERE id % 120 = 0 AND user_id <> 1;\n\nSELECT count(*) FROM orders WHERE user_id = 1",
  },
  {
    name: 'The second UPDATE is cheaper',
    story:
      'The first update of a row on a full page writes to all four indexes. The same statement again writes to none.',
    a: 'UPDATE orders SET total = total + 1 WHERE id = 50000;\n\nUPDATE orders SET total = total + 1 WHERE id = 50000',
    b: 'UPDATE orders SET total = total + 1 WHERE id = 50000',
  },
];
