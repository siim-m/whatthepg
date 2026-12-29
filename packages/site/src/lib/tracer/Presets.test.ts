import { existsSync } from 'node:fs';
import { dist } from '@whatthepg/engine/build/Paths';
import * as NodeServer from '@whatthepg/engine/runtime/NodeServer';
import type { Postgres } from '@whatthepg/engine/runtime/Postgres';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Fork from '@whatthepg/trace/Fork';
import type * as Plan from '@whatthepg/trace/Plan';
import { beforeAll, describe, expect, it } from 'vitest';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import { overview, startAt } from './Places.ts';
import type { Place } from './Places.ts';
import { type Preset, presets } from './Presets.ts';
import { tables } from './ShopTables.ts';

type Pair = readonly [a: Run.Run, b: Run.Run];

const warmUps = 2;

describe.skipIf(!existsSync(`${dist}/postgres.wasm`))('the playground', () => {
  let atlas: Atlas.Atlas;
  let detailOf: ReturnType<typeof NodeServer.openAtlas>['detailOf'];
  let sourceOf: ReturnType<typeof NodeServer.openAtlas>['sourceOf'];
  const pairs = new Map<Preset, Pair>();
  let shop: Postgres;

  const perform = async (script: string, isWarm: boolean): Promise<Run.Run> => {
    const server = await NodeServer.boot();
    const statements = server.split(script).map(({ sql }) => sql);
    const last = statements.at(-1) ?? '';

    for (const sql of [
      ...statements.slice(0, -1),
      ...Array<string>(isWarm ? warmUps : 0).fill(last),
    ])
      server.run(sql);

    return Run.make(atlas, { ...server.run(last, { recorded: true }), sql: last, isLive: false });
  };

  const pairOf = (name: string): Pair => {
    const pair = [...pairs].find(([preset]) => preset.name === name)?.[1];

    if (pair === undefined) throw new Error(`No preset called ${name}`);

    return pair;
  };

  const topOf = ({ plans }: Run.Run): Plan.PlanNode | undefined => plans[0];

  const callsOf = (pair: Pair, name: string): ReadonlyArray<number> =>
    pair.map(({ trace }) => Look.callsOf(atlas, trace, name));

  beforeAll(async () => {
    ({ atlas, detailOf, sourceOf } = NodeServer.openAtlas());
    shop = await NodeServer.boot();

    for (const preset of presets) {
      const isWarm = !preset.a.includes('UPDATE');

      pairs.set(preset, [await perform(preset.a, isWarm), await perform(preset.b, isWarm)]);
    }
  }, 120_000);

  const sourceOfFunction = async (functionIndex: number): Promise<FunctionSource> => {
    const detail = detailOf(functionIndex);

    if (detail === undefined) throw new Error(`The atlas has no function ${functionIndex}`);

    return {
      functionIndex,
      detail,
      path: Atlas.pathOf(atlas, functionIndex),
      isGenerated: false,
      lines: sourceOf(functionIndex),
    };
  };

  const see = (pair: Pair) =>
    overview(
      atlas,
      pair,
      Fork.compare(atlas, pair[0].trace, pair[1].trace).forks,
      sourceOfFunction
    );

  it.each(presets)('opens "$name" at the fork it is about', async ({ name, fork }) => {
    const { places } = await see(pairOf(name));
    const opened = places[startAt(places, fork)];

    expect(opened?.source.detail.name).toBe(fork.functionName);
    expect(opened?.line).toBeLessThanOrEqual(fork.line);
    expect(opened?.lastLine).toBeGreaterThanOrEqual(fork.line);
  });

  it.each(presets)('shows only lines of "$name" where the runs differ', async ({ name }) => {
    const { places } = await see(pairOf(name));

    expect(places.length).toBeGreaterThan(0);

    for (const { source, line, saw } of places) {
      expect(source.lines[line - 1]?.trim(), source.detail.name).not.toMatch(/^[{}]?$/u);
      expect(saw[0], `${source.detail.name}:${line}`).toBeDefined();
      expect(saw[0], `${source.detail.name}:${line}`).not.toBe(saw[1]);
    }
  });

  it.each([
    [
      'SELECT * FROM orders WHERE id = 42',
      'SELECT * FROM orders WHERE id = 42.0',
      'make_fn_arguments',
    ],
    [
      'SELECT count(*) FROM users WHERE id NOT IN (SELECT user_id FROM orders)',
      'SELECT count(*) FROM users u WHERE NOT EXISTS (SELECT FROM orders WHERE user_id = u.id)',
      'pull_up_sublinks_qual_recurse',
    ],
  ])('opens %s against %s where it starts', async (a, b, functionName) => {
    const { places } = await see([await perform(a, true), await perform(b, true)]);

    expect(places[startAt(places)]?.source.detail.name).toBe(functionName);
  });

  it.each(['SELECT  *  FROM orders WHERE id = 42', 'SELECT * FROM orders WHERE (id = 42)'])(
    'knows that %s is only read differently',
    async (sql) => {
      const plain = await perform('SELECT * FROM orders WHERE id = 42', true);
      const { places, asides } = await see([plain, await perform(sql, true)]);

      expect(places).toEqual([]);
      expect(asides).toContain('Text');
    }
  );

  const verdicts = (places: ReadonlyArray<Place>): ReadonlyArray<string> =>
    places.flatMap(({ source, line, saw }) =>
      saw.map((seen) => `${source.detail.name}:${line} ${seen}`)
    );

  it('says so when only one of the runs got to a condition', async () => {
    const { places } = await see(pairOf('Four indexes or none'));

    expect(verdicts(places).some((verdict) => verdict.endsWith(' never got here'))).toBe(true);
  });

  it('claims nothing about conditions that come after an error', async () => {
    const insert = (id: number) =>
      `INSERT INTO users VALUES (${id}, 'A', 'a@example.com', 'X', 'Y', now())`;

    const { places } = await see([
      await perform(insert(10_001), false),
      await perform(insert(42), false),
    ]);

    const names = places.map(({ source }) => source.detail.name);

    expect(names).toContain('_bt_check_unique');
    expect(names).not.toContain('ExecInsertIndexTuples');
    expect(names).not.toContain('PortalRunMulti');
  });

  it.each([
    [
      'the letter that differs, and not the loop over the letters',
      "SELECT id FROM users WHERE id = 10 AND name LIKE 'Ada%'",
      "SELECT id FROM users WHERE id = 10 AND name LIKE 'Bda%'",
      'UTF8_MatchText',
      361,
    ],
    [
      'the comparison in a page of the index, and not the loop around it',
      'SELECT * FROM orders WHERE id = 42',
      'SELECT * FROM orders WHERE id = 200000',
      '_bt_binsrch',
      400,
    ],
  ])('names %s', async (_, a, b, functionName, line) => {
    const { places } = await see([await perform(a, true), await perform(b, true)]);
    const here = places.filter(({ source }) => source.detail.name === functionName);

    expect(here.map((place) => place.line)).toContain(line);
  });

  it('names the part of a condition that a verdict is about', async () => {
    const { places } = await see([
      await perform("SELECT count(*) FROM orders WHERE status LIKE 'lost%'", true),
      await perform("SELECT count(*) FROM orders WHERE status LIKE '%lost'", true),
    ]);

    const inPart = places.filter(({ source, line }) =>
      /&& rel &&/u.test(source.lines[line - 1] ?? '')
    );

    expect(inPart.flatMap(({ saw }) => saw).every((seen) => !/^(?:true|false)$/u.test(seen))).toBe(
      true
    );
  });

  it('knows that an expression came out differently', async () => {
    const pick = (id: number) =>
      `SELECT CASE WHEN id = ${id} THEN 10 ELSE 20 END FROM orders WHERE id = 42`;

    const { places, asides } = await see([
      await perform(pick(42), true),
      await perform(pick(43), true),
    ]);

    expect(places).toEqual([]);
    expect(asides).toContain('Expression');
  });

  it('Max bigint + 1: only the second reads the whole table, and neither finds an order', () => {
    const pair = pairOf('Max bigint + 1');

    expect(pair.map((run) => topOf(run)?.['Node Type'])).toEqual(['Index Scan', 'Seq Scan']);
    expect(pair.map((run) => Run.rows(run).length)).toEqual([0, 0]);
  });

  it('8 vs 9 IN values: only nine are looked up in a hash table', () => {
    const [hashed, compared] = callsOf(pairOf('8 vs 9 IN values'), 'ExecEvalHashedScalarArrayOp');

    expect(hashed).toBe(tables[1]?.rows);
    expect(compared).toBe(0);
  });

  it('Dead-branch CTE: the whole table is read and copied for one order', () => {
    const [direct, copied] = pairOf('Dead-branch CTE').map(topOf);

    expect(direct?.['Node Type']).toBe('Index Scan');
    expect(copied?.['Actual Rows']).toBe(1);
    expect(copied?.Plans?.[0]?.['Subplan Name']).toBe('CTE o');
    expect(copied?.Plans?.[0]?.['Actual Rows']).toBe(tables[1]?.rows);
  });

  it('1 KB short of work_mem: the last order is the one too many', () => {
    const pair = pairOf('1 KB short of work_mem');
    const [memory, disk] = pair.map(topOf);

    expect(memory?.['Sort Space Type']).toBe('Memory');
    expect(memory?.['Temp Written Blocks']).toBe(0);
    expect(disk?.['Sort Space Type']).toBe('Disk');
    expect(disk?.['Temp Written Blocks']).toBeGreaterThan(500);
    // WARNING: a run is written whenever memory is full, so a second one would mean it was full before the last row.
    expect(callsOf(pair, 'inittapes')).toEqual([0, 1]);
    expect(callsOf(pair, 'writetup_heap')).toEqual([0, tables[1]?.rows]);
    expect(callsOf(pair, 'tuplesort_sort_memtuples')).toEqual([1, 1]);
  });

  it('Almost index-only: the same count, from many more pages', () => {
    const pair = pairOf('Almost index-only');
    const scans = pair.map((run) => Look.scans(run)[0]);

    expect(scans.map((scan) => scan?.['Node Type'])).toEqual([
      'Index Only Scan',
      'Index Only Scan',
    ]);
    expect(scans[0]?.['Heap Fetches']).toBe(0);
    expect(scans[1]?.['Heap Fetches']).toBeGreaterThan(100);
    expect(Run.rows(pair[0])).toEqual(Run.rows(pair[1]));
  });

  it('Four indexes or none: the first update adds four entries, the second none', () => {
    const pair = pairOf('Four indexes or none');

    expect(callsOf(pair, 'btinsert')).toEqual([0, 4]);
    expect(Run.pages(pair[0])).toBeLessThan(Run.pages(pair[1]));
  });

  it('describes the shop as it is', () => {
    const answer = (sql: string) =>
      Run.rows(Run.make(atlas, { ...shop.run(sql), sql, isLive: false }));

    for (const { name, rows, columns } of tables) {
      expect(answer(`SELECT count(*) FROM ${name}`)).toEqual([[String(rows)]]);

      const indexes = `SELECT indisprimary FROM pg_index
        WHERE indrelid = attrelid AND indkey[0] = attnum`;

      expect(
        answer(`SELECT attname,
            replace(format_type(atttypid, atttypmod), 'timestamp with time zone', 'timestamptz'),
            CASE (${indexes}) WHEN true THEN 'primary key' WHEN false THEN 'index' END
          FROM pg_attribute WHERE attrelid = '${name}'::regclass AND attnum > 0 ORDER BY attnum`)
      ).toEqual(columns.map((column) => [column.name, column.type, column.index ?? null]));
    }

    expect(
      answer('SELECT name, installed_version IS NOT NULL FROM pg_available_extensions ORDER BY 1')
    ).toEqual([
      ['pageinspect', 't'],
      ['pg_trgm', 'f'],
      ['plpgsql', 't'],
    ]);
  });
});
