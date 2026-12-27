import { existsSync } from 'node:fs';
import * as Plan from '@whatthepg/trace/Plan';
import * as Wire from '@whatthepg/trace/Wire';
import { beforeAll, describe, expect, it } from 'vitest';
import { outputRoot } from '../build/Paths.ts';
import * as NodeServer from './NodeServer.ts';
import type { Postgres } from './Postgres.ts';

interface Step {
  readonly name: string | undefined;
  readonly title: string;
  readonly hasRun: boolean;
  readonly details: ReadonlyArray<string>;
}

const skipped =
  /^(?:Rows Removed by [\w ]+: 0$|Batches|Buckets|Buffers|Cache Mode|Estimates|Heap Blocks|Hits|Index Searches|Storage|(?:Full-sort|Pre-sorted) Groups|Sampling|Conflicting Tuples|Tuples|Planning|\s*I\/O)/u;

const readText = (lines: ReadonlyArray<string>): ReadonlyArray<Step> => {
  const steps: Array<{ -readonly [Key in keyof Step]: Step[Key] } & { details: Array<string> }> =
    [];

  let name: string | undefined;

  for (const line of lines) {
    const node = /^\s*(?:->\s+)?(?<title>\S.*?) {2}\(cost=[^)]*\)(?<actual>.*)$/u.exec(line);
    const words = line.trim();

    if (node?.groups !== undefined) {
      const { title = '', actual = '' } = node.groups;

      steps.push({ name, title, hasRun: actual.includes('actual'), details: [] });
      name = undefined;
    } else if (/^(?:CTE|InitPlan|SubPlan) /u.test(words)) name = words;
    else if (!skipped.test(words)) steps.at(-1)?.details.push(words);
  }

  return steps;
};

describe.skipIf(!existsSync(`${outputRoot}/postgres.wasm`))('plans', () => {
  let server: Postgres;

  beforeAll(async () => {
    server = await NodeServer.boot();
    server.run(`CREATE TABLE "Odd Name" ("Id" int PRIMARY KEY, n int UNIQUE);
      CREATE TABLE parts (n int) PARTITION BY RANGE (n);
      CREATE TABLE parts_1 PARTITION OF parts FOR VALUES FROM (1) TO (10);
      CREATE TABLE parts_2 PARTITION OF parts FOR VALUES FROM (10) TO (20)`);
  });

  it.each([
    'SELECT * FROM orders o WHERE id = 42',
    'SELECT * FROM orders ORDER BY id DESC LIMIT 3',
    "SELECT count(*) FROM orders WHERE user_id = 1 AND status = 'lost'",
    "SELECT * FROM orders WHERE user_id IN (5, 6) OR status = 'lost'",
    'SELECT status, count(*) FROM orders GROUP BY status HAVING count(*) > 10',
    'SELECT user_id, count(*) FROM orders GROUP BY user_id ORDER BY user_id LIMIT 5',
    'SELECT status, user_id, count(*) FROM orders WHERE id < 50 GROUP BY GROUPING SETS ((status), (user_id), ())',
    'SELECT status, user_id, count(*) FROM orders WHERE id < 50 GROUP BY ROLLUP (status, user_id)',
    'SELECT * FROM users u WHERE NOT EXISTS (SELECT 1 FROM orders WHERE user_id = u.id)',
    'SELECT * FROM users u LEFT JOIN orders o ON o.user_id = u.id AND o.total > 100',
    'SELECT * FROM users u FULL JOIN orders o ON o.user_id = u.id',
    'SELECT * FROM users u LEFT JOIN orders o ON o.user_id = u.id WHERE u.id < 3',
    'SELECT * FROM users WHERE id IN (SELECT user_id FROM orders WHERE total > 190)',
    'WITH o AS MATERIALIZED (SELECT * FROM orders) SELECT * FROM o a, o WHERE a.id = 1 AND o.id = 2',
    'WITH RECURSIVE t AS (SELECT 1 AS n UNION ALL SELECT n + 1 FROM t WHERE n < 5) SELECT * FROM t',
    'SELECT id, (SELECT max(total) FROM orders WHERE user_id = u.id) FROM users u WHERE id < 5',
    'SELECT * FROM orders WHERE total > (SELECT avg(total) FROM orders) LIMIT 5',
    'SELECT * FROM generate_series(1, 5) AS n JOIN (VALUES (1), (2)) AS v (x) ON x = n',
    'SELECT n FROM generate_series(1, 5) n EXCEPT SELECT 3',
    'SELECT id FROM orders WHERE id < 9 INTERSECT ALL SELECT id FROM users ORDER BY 1',
    'SELECT id, row_number() OVER w FROM orders WHERE id < 9 WINDOW w AS (PARTITION BY status ORDER BY id)',
    'SELECT * FROM (SELECT id, row_number() OVER (ORDER BY id) r FROM orders) x WHERE r < 5',
    'SELECT DISTINCT status FROM orders',
    'SELECT * FROM orders ORDER BY user_id, id LIMIT 5',
    "SELECT * FROM orders WHERE ctid = '(3,4)'",
    "SELECT * FROM orders WHERE ctid < '(0,4)' AND id > 2",
    'SELECT 1 WHERE false',
    'SELECT * FROM orders WHERE false',
    'SELECT max(id) FROM orders',
    'SELECT * FROM orders, users WHERE orders.id = 1 AND users.id = 5',
    'SELECT * FROM orders WHERE id = 1 AND now() IS NULL',
    "SELECT o.id FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id < 400 AND u.city = 'Paris'",
    'SELECT * FROM "Odd Name" "X" WHERE "Id" = 3',
    'SELECT * FROM parts WHERE n > 2',
    'SELECT * FROM parts p ORDER BY n',
    'INSERT INTO "Odd Name" VALUES (1, 1) ON CONFLICT DO NOTHING',
    'INSERT INTO "Odd Name" AS o VALUES (1, 1) ON CONFLICT ("Id") DO UPDATE SET n = 2 WHERE o.n = 1',
    'UPDATE orders SET total = total + 1 WHERE id = 42',
    "DELETE FROM users USING orders WHERE users.id = orders.user_id AND status = 'none'",
    'SELECT * FROM orders WHERE id = 42 FOR UPDATE',
    'SELECT * FROM orders TABLESAMPLE SYSTEM (1) REPEATABLE (1) WHERE id < 100',
  ])('are told in the words of EXPLAIN: %s', (sql) => {
    const explain = `EXPLAIN (ANALYZE, BUFFERS OFF, TIMING OFF, SUMMARY OFF) ${sql}`;

    server.run('BEGIN');
    const { reply, plans } = server.run(explain);
    server.run('ROLLBACK');

    const { results, error } = Wire.read(reply);
    const [plan, ...others] = plans.map(Plan.parse);

    if (plan === undefined) throw new Error(`No plan: ${error?.message}`);

    const sort = (texts: ReadonlyArray<string>): ReadonlyArray<string> =>
      texts.filter((detail) => !skipped.test(detail)).toSorted();

    expect(others).toEqual([]);

    const told = Plan.nodes(plan).map((node) => ({
      name: node['Subplan Name'],
      title: Plan.title(node),
      hasRun: Plan.hasRun(node),
      details: sort(Plan.details(node).map(({ label, text }) => `${label}: ${text}`)),
    }));

    const expected = readText((results.at(-1)?.rows ?? []).map(([line]) => line ?? ''));

    expect(told).toEqual(expected.map((step) => ({ ...step, details: sort(step.details) })));
  });

  it('say so when they were not run', () => {
    const { plans } = server.run('EXPLAIN SELECT * FROM orders WHERE id = 42');

    expect(plans.map(Plan.parse).map(Plan.hasRun)).toEqual([false]);
  });
});
