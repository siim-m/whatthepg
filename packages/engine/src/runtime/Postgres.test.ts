import { existsSync } from 'node:fs';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import * as Fork from '@whatthepg/trace/Fork';
import * as Plan from '@whatthepg/trace/Plan';
import * as Trace from '@whatthepg/trace/Trace';
import * as Wire from '@whatthepg/trace/Wire';
import { beforeAll, describe, expect, it } from 'vitest';
import { outputRoot } from '../build/Paths.ts';
import * as NodeServer from './NodeServer.ts';
import type { Postgres } from './Postgres.ts';

describe.skipIf(!existsSync(`${outputRoot}/postgres.wasm`))('the built server', () => {
  let atlas: Atlas.Atlas;
  let detailOf: ReturnType<typeof NodeServer.openAtlas>['detailOf'];
  let server: Postgres;

  beforeAll(async () => {
    ({ atlas, detailOf } = NodeServer.openAtlas());
    server = await NodeServer.boot();
  });

  const errorOf = (sql: string, recorded = false): string | undefined =>
    Wire.read(server.run(sql, { recorded }).reply).error?.message;

  const traceOf = (sql: string): Trace.Trace => {
    const { words, counts } = server.run(sql, { recorded: true });

    return Trace.decode(atlas, words, counts);
  };

  const framesOf = (trace: Trace.Trace, name: string): ReadonlyArray<number> =>
    Array.from({ length: trace.frames.count }, (_, frame) => frame).filter(
      (frame) => Atlas.nameOf(atlas, trace.frames.functionIndex[frame] ?? 0) === name
    );

  it.each([false, true])('stops slow queries, recorded: %s', (recorded) => {
    server.run("SET statement_timeout = '300ms'");
    const startedAt = performance.now();

    expect(errorOf('SELECT count(*) FROM orders a, orders b', recorded)).toContain('timeout');
    expect(performance.now() - startedAt).toBeLessThan(4000);
    server.run('RESET statement_timeout');
  });

  it('lets Postgres notice that its stack runs out', () => {
    expect(errorOf(`SELECT ${'1+'.repeat(5000)}1`)).toContain('stack depth limit exceeded');
    expect(errorOf('SELECT 1')).toBeUndefined();
  });

  it.each(["SELECT repeat('x', 100000000)", 'SELECT o.* FROM orders o, generate_series(1, 300)'])(
    'fails %s, which would fill the tab, and goes on',
    (sql) => {
      expect(errorOf(sql)).toContain('more than fits');
      expect(errorOf('SELECT 1')).toBeUndefined();
    }
  );

  it('runs out of memory before a phone would, and goes on', async () => {
    const used = await NodeServer.boot();
    const answerTo = (sql: string) => Wire.read(used.run(sql).reply);
    const atStart = used.memory();

    answerTo('CREATE TABLE filled AS SELECT * FROM orders, generate_series(1, 3)');

    const withFiles = used.memory();

    expect(withFiles).toBeGreaterThan(atStart);
    expect(
      answerTo("SELECT string_agg(repeat('x', 1000), '') FROM generate_series(1, 400000)").error
        ?.message
    ).toContain('out of memory');
    expect(used.memory()).toBeGreaterThan(withFiles);
    expect(used.memory()).toBeLessThan(1024 ** 3);
    expect(answerTo('SELECT 1').error).toBeUndefined();
  });

  it('takes scripts apart as Postgres does', () => {
    const script = `SELECT E'it\\'s; fine' /* a /* b; */ c; */;
      DO $f1$ BEGIN PERFORM 1; END $f1$;
      CREATE FUNCTION f() RETURNS int BEGIN ATOMIC SELECT 1; SELECT 2; END;
      -- a comment; with a semicolon
      SELECT 'õ;';
      SELECT 3 -- the last`;

    expect(server.split(script).map(({ sql }) => sql.split(/\s+/u)[0])).toEqual([
      'SELECT',
      'DO',
      'CREATE',
      'SELECT',
      'SELECT',
    ]);
    expect(server.split(script)[3]?.sql).toBe("SELECT 'õ;'");
    expect(server.split(' -- nothing')).toEqual([]);
    expect(server.split('SELEC 1; SELECT 2')).toEqual([
      { sql: 'SELEC 1; SELECT 2', isRepeatable: false },
    ]);
  });

  it.each([
    ['SELECT * FROM orders', true],
    ['(SELECT 1) UNION SELECT 2', true],
    ['EXPLAIN UPDATE orders SET total = 0', true],
    ['EXPLAIN ANALYZE UPDATE orders SET total = 0', false],
    ['SELECT * INTO copy FROM users', false],
    ['SELECT * FROM users FOR UPDATE', false],
    ["SELECT nextval('s')", false],
    ['WITH gone AS (DELETE FROM users RETURNING *) SELECT * FROM gone', false],
    ['BEGIN', false],
    ['SELECT pg_advisory_unlock(1)', false],
    ["SELECT pg_create_physical_replication_slot('x')", false],
  ])('knows whether %s can run twice', (sql, isRepeatable) => {
    expect(server.split(sql)).toEqual([{ sql, isRepeatable }]);
  });

  it('has the stemmers and time zones that people try', () => {
    expect(errorOf("SELECT to_tsvector('running cats') @@ to_tsquery('run')")).toBeUndefined();
    expect(errorOf("SET TIME ZONE 'Africa/Cairo'")).toBeUndefined();
    server.run('RESET TIME ZONE');
  });

  it('lists only the plan of the statement itself', () => {
    server.run(`CREATE TABLE log (n int);
      CREATE FUNCTION note() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO log VALUES (1); RETURN NULL; END $$;
      CREATE TABLE watched (n int);
      CREATE TRIGGER t AFTER INSERT ON watched FOR EACH ROW EXECUTE FUNCTION note()`);

    const { plans } = server.run('INSERT INTO watched VALUES (1)');

    expect(plans.map((plan) => Plan.parse(plan)['Relation Name'])).toEqual(['watched']);
  });

  it('logs every loop to the same length, and how long it was', () => {
    server.run('SELECT * FROM orders LIMIT 1');
    server.run('SELECT * FROM orders LIMIT 1');

    const [short, long] = [30, 40].map((limit) => traceOf(`SELECT * FROM orders LIMIT ${limit}`));

    if (short === undefined || long === undefined) throw new Error('Nothing ran');

    const { forks, isWhole } = Fork.compare(atlas, short, long);

    expect(isWhole).toBe(true);
    expect(new Set(forks.map(({ kind }) => kind))).toEqual(new Set(['Rounds']));
    expect(forks.some(({ rounds }) => rounds?.join() === '31,41')).toBe(true);
  });

  it('counts what one call ran exactly as often as it ran', () => {
    const trace = traceOf('SELECT * FROM orders ORDER BY total LIMIT 10');

    const calledOnce = Array.from({ length: trace.frames.count }, (_, frame) => frame).filter(
      (frame) =>
        trace.frames.isPartial[frame] === 0 &&
        trace.counts[atlas.baseOfFunction[trace.frames.functionIndex[frame] ?? 0] ?? 0] === 1
    );

    expect(calledOnce.length).toBeGreaterThan(100);

    for (const frame of calledOnce) {
      const functionIndex = trace.frames.functionIndex[frame] ?? 0;
      const base = atlas.baseOfFunction[functionIndex] ?? 0;
      const hits = Explain.frameHits(atlas, trace, frame);

      const regions = (atlas.index.kinds[functionIndex] ?? '').lastIndexOf('r');

      for (let region = 0; region <= regions; region += 1) {
        expect(hits(region), `${Atlas.nameOf(atlas, functionIndex)} region ${region}`).toBe(
          trace.counts[base + region]
        );
      }
    }
  });

  it('puts what follows a caught error in the block that caught it', () => {
    const trace = traceOf(
      'DO $$ BEGIN BEGIN PERFORM 1/0; END; EXCEPTION WHEN division_by_zero THEN PERFORM 2; END $$'
    );

    for (let at = 0; at < trace.eventCount; at += 1) {
      const site = trace.words[trace.offsets[at] ?? 0] ?? 0;

      if (site < atlas.index.firstSite) continue;

      expect(atlas.functionOfSite[site]).toBe(trace.frames.functionIndex[trace.frameOf[at] ?? 0]);
    }
  });

  it('says where a log that fills up starts to miss things, and stays in order', () => {
    const tables = Array.from({ length: 60 }, (_, index) => index);

    const trace = traceOf(`DO $$ BEGIN
      ${tables
        .map(
          (
            index
          ) => `CREATE TABLE busy_${index} AS SELECT i, md5(i::text) AS t FROM generate_series(1, 50) AS i;
      CREATE INDEX ON busy_${index} (t);
      ANALYZE busy_${index};
      PERFORM count(*) FROM busy_${index} a JOIN busy_${index} b USING (t) JOIN busy_${index} c USING (t) JOIN orders o ON o.id = a.i;`
        )
        .join('\n')}
    END $$`);

    expect(trace.completeUntil).toBeLessThan(trace.eventCount);
    expect(trace.words.length).toBeLessThanOrEqual(4 * 1024 * 1024);
    expect(errorOf('SELECT 1')).toBeUndefined();

    const strays = Array.from({ length: trace.eventCount }, (_, at) => at).filter((at) => {
      const site = trace.words[trace.offsets[at] ?? 0] ?? 0;

      return (
        site >= atlas.index.firstSite &&
        atlas.functionOfSite[site] !== trace.frames.functionIndex[trace.frameOf[at] ?? 0]
      );
    });

    expect(strays).toEqual([]);
  });

  it('notices what functions write', () => {
    server.run(`CREATE TABLE notes (n int);
      CREATE FUNCTION add_note() RETURNS bigint LANGUAGE sql AS 'INSERT INTO notes VALUES (1); SELECT count(*) FROM notes'`);

    expect(server.run('SELECT add_note()').wrote).toBe(true);
    expect(server.run('SELECT * FROM notes').wrote).toBe(false);
    server.run('BEGIN');
    expect(server.run('SELECT add_note()').wrote).toBe(true);
    server.run('ROLLBACK');
    expect(server.split("SELECT set_config('work_mem', '64kB', false)")[0]?.isRepeatable).toBe(
      false
    );
  });

  it('reads numbers with the sign that the code gives them', () => {
    const trace = traceOf('SELECT * FROM orders ORDER BY id DESC LIMIT 1');

    const directions = framesOf(trace, 'btgettuple').flatMap((frame) => {
      const functionIndex = trace.frames.functionIndex[frame] ?? 0;
      const direction = detailOf(functionIndex)?.values.find(({ name }) => name === 'dir');

      return [...Explain.ownEvents(atlas, trace, frame)]
        .filter(({ site }) => site === direction?.site)
        .map(({ event }) => Explain.valueAt(atlas, trace, event)?.value);
    });

    expect(directions).toContain(-1);
  });
});
