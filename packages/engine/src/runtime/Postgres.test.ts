import { existsSync } from 'node:fs';
import * as Atlas from '@wyq/trace/Atlas';
import * as Explain from '@wyq/trace/Explain';
import * as Fork from '@wyq/trace/Fork';
import * as Plan from '@wyq/trace/Plan';
import * as Trace from '@wyq/trace/Trace';
import * as Wire from '@wyq/trace/Wire';
import { beforeAll, describe, expect, it } from 'vitest';
import { outputRoot } from '../build/Paths.ts';
import * as NodeServer from './NodeServer.ts';
import type { Postgres } from './Postgres.ts';

describe.skipIf(!existsSync(`${outputRoot}/postgres.wasm`))('the built server', () => {
  const { atlas, detailOf } = NodeServer.openAtlas();
  let server: Postgres;

  beforeAll(async () => {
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

  it('fails a query whose result would fill the tab, and goes on', () => {
    expect(errorOf("SELECT repeat('x', 100000000)")).toContain('more than fits');
    expect(errorOf('SELECT o.* FROM orders o, generate_series(1, 300)')).toContain(
      'more than fits'
    );
    expect(errorOf('SELECT count(*) FROM orders')).toBeUndefined();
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

  it('survives a log that fills up deep inside recursion', () => {
    server.run(`CREATE FUNCTION fill(depth int) RETURNS bigint LANGUAGE plpgsql AS $$
        BEGIN
          IF depth > 0 THEN RETURN fill(depth - 1); END IF;
          RETURN (SELECT count(*) FROM generate_series(1, 20) a, generate_series(1, 20) b, generate_series(1, 20) c,
            LATERAL (SELECT md5(a.a::text || b.b || c.c) ORDER BY 1) d, LATERAL (SELECT upper(d.md5)) e);
        END $$`);
    server.run("SET max_stack_depth = '2MB'");

    const trace = traceOf('SELECT fill(60), fill(30), fill(10)');

    expect(trace.words.length).toBeLessThanOrEqual(4 * 1024 * 1024);
    expect(errorOf('SELECT 1')).toBeUndefined();
    server.run('RESET max_stack_depth');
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
