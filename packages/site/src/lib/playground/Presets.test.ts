import { existsSync } from 'node:fs';
import { outputRoot } from '@wyq/engine/build/Paths';
import * as NodeServer from '@wyq/engine/runtime/NodeServer';
import type { Postgres } from '@wyq/engine/runtime/Postgres';
import * as Atlas from '@wyq/trace/Atlas';
import type * as Plan from '@wyq/trace/Plan';
import { beforeAll, describe, expect, it } from 'vitest';
import * as Decide from '#lib/run/Decide.ts';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import { mainForks } from './MainForks.ts';
import { placeOf } from './Places.ts';
import { type Preset, presets } from './Presets.ts';
import { tables } from './Shop.ts';

const warmUps = 2;

describe.skipIf(!existsSync(`${outputRoot}/postgres.wasm`))('the playground', () => {
  const { atlas, detailOf, sourceOf } = NodeServer.openAtlas();
  const pairs = new Map<Preset, Decide.Pair>();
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

  const pairOf = (name: string): Decide.Pair => {
    const pair = [...pairs].find(([preset]) => preset.name === name)?.[1];

    if (pair === undefined) throw new Error(`No preset called ${name}`);

    return pair;
  };

  const topOf = ({ plans }: Run.Run): Plan.PlanNode | undefined => plans[0];

  const callsOf = (pair: Decide.Pair, name: string): ReadonlyArray<number> =>
    pair.map(({ trace }) => Look.callsOf(atlas, trace, name));

  beforeAll(async () => {
    shop = await NodeServer.boot();

    for (const preset of presets) {
      const isWarm = !preset.a.includes('UPDATE');

      pairs.set(preset, [await perform(preset.a, isWarm), await perform(preset.b, isWarm)]);
    }
  }, 120_000);

  it.each(presets)('opens "$name" at the fork it is about', ({ name, fork }) => {
    const pair = pairOf(name);
    const { forks } = Decide.compare(atlas, pair);

    const lines = mainForks(atlas, [pair[0].trace, pair[1].trace], forks).flatMap((entry) => {
      const { functionIndex } = entry.fork;
      const detail = detailOf(functionIndex);

      if (detail === undefined || Atlas.nameOf(atlas, functionIndex) !== fork.functionName)
        return [];

      const place = placeOf(atlas, pair, entry.fork, {
        functionIndex,
        detail,
        path: Atlas.pathOf(atlas, functionIndex),
        isGenerated: false,
        lines: sourceOf(functionIndex),
      });

      return [{ from: place.line, to: place.lastLine, saw: place.saw }];
    });

    const opened = lines.filter(({ from, to }) => fork.line >= from && fork.line <= to);

    expect(opened, JSON.stringify(lines)).toHaveLength(1);
    expect(opened[0]?.saw[0]).not.toBe(opened[0]?.saw[1]);
  });

  it('One too big: only the second reads the whole table, and neither finds an order', () => {
    const pair = pairOf('One too big');

    expect(pair.map((run) => topOf(run)?.['Node Type'])).toEqual(['Index Scan', 'Seq Scan']);
    expect(pair.map((run) => Run.rows(run).length)).toEqual([0, 0]);
  });

  it('The ninth value: only nine are looked up in a hash table', () => {
    const [hashed, compared] = callsOf(pairOf('The ninth value'), 'ExecEvalHashedScalarArrayOp');

    expect(hashed).toBe(tables[1]?.rows);
    expect(compared).toBe(0);
  });

  it('Say it twice: the whole table is read and copied for one order', () => {
    const [direct, copied] = pairOf('Say it twice').map(topOf);

    expect(direct?.['Node Type']).toBe('Index Scan');
    expect(copied?.['Actual Rows']).toBe(1);
    expect(copied?.Plans?.[0]?.['Subplan Name']).toBe('CTE o');
    expect(copied?.Plans?.[0]?.['Actual Rows']).toBe(tables[1]?.rows);
  });

  it('A kilobyte short: the last order is the one too many', () => {
    const pair = pairOf('A kilobyte short');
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
