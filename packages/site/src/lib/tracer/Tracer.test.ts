import { existsSync } from 'node:fs';
import { dist } from '@whatthepg/engine/build/Paths';
import * as NodeServer from '@whatthepg/engine/runtime/NodeServer';
import type { Postgres } from '@whatthepg/engine/runtime/Postgres';
import * as Atlas from '@whatthepg/trace/Atlas';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import {
  analyze,
  choiceOf,
  evidenceOf,
  liveLimit,
  newestFirst,
} from '#lib/how-it-works/LimitExample.ts';
import { chartOf, returnAfter } from '#lib/how-it-works/TraceChart.ts';
import * as Call from '#lib/run/Call.ts';
import { scans } from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';
import type { Session } from '#lib/run/Session.ts';
import { catalog, selectFrom } from './Catalog.ts';
import { differences } from './Differences.ts';
import { directoryOf } from './Directory.ts';
import {
  canWarmPair,
  empty,
  repeatedIds,
  runSQL,
  trial,
  workOf,
  type Result,
} from './Execution.ts';
import {
  experiments,
  emptySQL,
  pageSql,
  sandbox,
  savedRun,
  variantOf,
  type Experiment,
  type Side,
} from './Experiments.ts';
import { decisionOf } from './LimitEvidence.ts';
import { eventAt, resolveTarget, tourOf } from './Tour.ts';

const [lookup, limit, pages, sixth, already] = experiments;

describe('matching a walkthrough to the SQL that actually ran', () => {
  it('only recognizes supported edits in a fresh shop', () => {
    expect(variantOf('lookup', 0, 'select * from orders where id=88.00;')).toMatchObject({
      literal: '88.00',
      decimal: true,
    });
    expect(variantOf('limit', 1, limit.sql[1].replace('34', '35'))).toMatchObject({ limit: 35 });
    expect(variantOf('pages', 1, pageSql(1, true))).toMatchObject({ stable: true });
    expect(variantOf('sql', 0, lookup.sql[0])).toBeUndefined();
    expect(variantOf('limit', 1, limit.sql[1].replace('2025', '2024'))).toBeUndefined();
    expect(variantOf('lookup', 0, lookup.sql[0].replace('42', '100001'))).toBeUndefined();
    expect(variantOf('lookup', 0, 'DROP TABLE orders; ' + lookup.sql[0])).toBeUndefined();
    expect(variantOf('sixth', 0, sixth.sql[1])).toBeUndefined();
  });
});

describe.skipIf(!existsSync(dist + '/postgres.wasm'))(
  'recording real queries in the debugger',
  () => {
    let files: ReturnType<typeof NodeServer.openAtlas>;
    beforeAll(() => {
      files = NodeServer.openAtlas();
    });

    const source: Pick<Lab, 'functionSource'> = {
      async functionSource(functionIndex) {
        const detail = files.detailOf(functionIndex);

        if (!detail) throw new Error('Missing function ' + functionIndex);

        return {
          functionIndex,
          detail,
          lines: files.sourceOf(functionIndex),
          path: Atlas.pathOf(files.atlas, functionIndex),
          isGenerated: false,
        };
      },
    };

    // WARNING: a query that takes 250 ms is only timed once, so these can't depend on how fast this machine is.
    const engine = (milliseconds = 10) => {
      let server: Postgres | undefined;
      const history: string[][] = [];

      const open = async (session: Session) => {
        if (!server) {
          server = await NodeServer.boot();

          for (const sql of session.setup) server.run(sql);
          history.push([]);
        }

        return server;
      };

      const lab: Pick<Lab, 'run' | 'split' | 'reset'> = {
        async split(session, script) {
          return (await open(session)).split(script);
        },
        async reset() {
          server = undefined;
        },
        async run(session, sql, options) {
          const pg = await open(session);
          history.at(-1)?.push(sql);

          for (let i = 0; i < (options?.warmUps ?? 0); i++) pg.run(sql);
          const parts = pg.run(sql, { recorded: options?.isRecorded ?? true });

          return Run.make(files.atlas, { ...parts, sql, milliseconds, isLive: true });
        },
      };

      const execute = (
        scenario: Experiment,
        side: Side,
        sql = scenario.sql[side],
        allowWarmup = true
      ) =>
        runSQL(lab, {
          session: scenario.key === 'sql' ? empty : trial,
          scenario,
          side,
          sql,
          number: 1,
          stage: () => undefined,
          isStopped: () => false,
          allowWarmup,
        });

      return { execute, lab, history };
    };

    const inspect = async (scenario: Experiment, result: Result) => {
      const { stops, focus } = await tourOf(source, files.atlas, result, scenario.key);
      const stop = stops[focus];
      expect(result.run.reply.error).toBeUndefined();
      expect(stops.every((stop, i) => stop.event > (stops[i - 1]?.event ?? -1))).toBe(true);
      expect(stops.every((stop) => stop.event < result.run.trace.eventCount)).toBe(true);

      if (!stop?.call) throw new Error('Missing decision in ' + scenario.key);
      const moment = Call.momentAt(stop.call, stop.event);
      expect(moment.values.get(moment.line)).toContain(stop.value);

      return { line: moment.line, fn: stop.call.source.detail.name, value: stop.value };
    };

    it('connects type conversion to the selected source event even for a different order', async () => {
      const { execute } = engine();
      const whole = 'SELECT *\nFROM orders\nWHERE id = 88;';
      const decimal = 'SELECT *\nFROM orders\nWHERE id = 88.0;';
      const a = await execute(lookup, 0, whole);
      const b = await execute(lookup, 1, decimal);
      expect(await inspect(lookup, a)).toEqual({
        line: 2023,
        fn: 'make_fn_arguments',
        value: '23 != 23 is false',
      });
      expect(await inspect(lookup, b)).toEqual({
        line: 2023,
        fn: 'make_fn_arguments',
        value: '23 != 1700 is true',
      });
      expect(Run.rows(a.run)).toEqual(Run.rows(b.run));
      expect([workOf(a.run).checked, workOf(b.run).checked]).toEqual([1, 100000]);
      const diff = await differences(source, files.atlas, [a.run, b.run]);
      const branch = diff.branches.find((item) => item.name === 'make_fn_arguments');
      expect(branch?.line).toBe(2023);
      expect(branch?.values.map((value) => value.text)).toEqual([
        '23 != 23 is false',
        '23 != 1700 is true',
      ]);
      expect((await differences(source, files.atlas, [a.run, a.run])).branches).toEqual([]);
    });

    it('looks up the saved LIMIT by SQL and measures a new limit from its own plan', async () => {
      const { execute } = engine();
      const a = await execute(limit, 0);
      const b = await execute(limit, 1);
      const other = await execute(limit, 0, limit.sql[0].replace('33', '32'));
      expect(savedRun(limit, 0, [b.run, a.run])).toBe(a.run);
      expect([a, b, other].map((result) => workOf(result.run).checked)).toEqual([
        98592, 1441, 98591,
      ]);
      expect((await inspect(limit, a)).line).toBe(199);
      expect((await inspect(limit, b)).value).toContain('is true');
      expect((await inspect(limit, other)).value).toContain('is false');
      const tour = await tourOf(source, files.atlas, a, 'limit');
      expect(
        tour.stops.find((s) => s.call?.source.detail.name === 'adjust_limit_rows_costs')?.detail
      ).toContain('2,494');
      expect(a.timing?.samples).toBe(3);
    });

    it('times a slow query just once', async () => {
      const { execute } = engine(300);
      const { timing } = await execute(limit, 0);
      expect(timing).toEqual({ ms: 300, samples: 1 });
    });

    it('proves the choices for 33 and 34 at the recorded comparisons in Postgres', async () => {
      const { execute } = engine();
      const a = await execute(limit, 0);
      const b = await execute(limit, 1);
      const evidence = await evidenceOf(source, files.atlas, [a, b]);

      if (!evidence) throw new Error('Expected cost comparisons for the guided example');
      const [id, date] = evidence.costs;
      expect(id.margin).toMatchObject({ line: 199, passed: false });
      expect(id.startup).toMatchObject({ line: 215, passed: false });
      expect(date.margin).toMatchObject({ line: 199, passed: true });
      expect(date.startup).toMatchObject({ line: 203, passed: true });
      expect(evidence.reverse).toMatchObject({
        line: 211,
        passed: true,
        left: '93.5112',
        right: '92.904',
      });
      expect(evidence.final).toMatchObject({
        line: 97,
        passed: true,
        left: '93.7986',
        right: '94.7626',
      });
      expect(choiceOf({ ...id, startup: undefined })).toBeUndefined();
      expect(choiceOf({ ...id, reverse: undefined })).toBeUndefined();
      expect(choiceOf({ ...date, final: undefined })).toBeUndefined();
      expect(id.final).toBeUndefined();
      expect(date.reverse).toBeUndefined();
      expect(evidence.final.call.source.detail.name).toBe('compare_path_costs');
      expect(evidence.reverse.call.source.detail.name).toBe('compare_path_costs_fuzzily');

      for (const check of [id.margin, date.margin, evidence.reverse, evidence.final]) {
        const moment = Call.momentAt(check.call, check.event);
        expect(moment.line).toBe(check.line);
        expect(moment.values.get(check.line)).toContain(
          check.left + ' ' + check.operator + ' ' + check.right
        );
      }

      expect(await evidenceOf(source, files.atlas, [b, a])).toBeUndefined();

      const measured = analyze([a, b], {
        orders: 100000,
        firstMatch: 98560,
        matches: 1441,
        benchmark: [0, 0],
      });

      expect(measured.saved).toBe(false);
      expect(measured.times).toEqual([a.timing?.ms, b.timing?.ms]);
    });

    it('places the comparison inside planning and follows its recorded return only in complete calls', async () => {
      const { execute } = engine();
      const a = await execute(limit, 0);
      const b = await execute(limit, 1);
      const evidence = await evidenceOf(source, files.atlas, [a, b]);

      if (!evidence) throw new Error('Missing LIMIT comparison');
      const graph = chartOf(files.atlas, b.run);
      expect(graph.events).toBe(b.run.trace.eventCount);
      expect(graph.parts.map((p) => p.name)).toEqual(['Parse', 'Analyze', 'Plan', 'Execute']);
      expect(graph.parts.at(-1)?.to).toBe(graph.events);

      for (const [i, part] of graph.parts.entries()) {
        expect(part.from).toBe(graph.parts[i - 1]?.to ?? 0);
        expect(part.path).toMatch(/^M/u);
      }

      const test = evidence.final;
      const exit = returnAfter(test, b.run);
      expect(graph.parts.find((p) => p.from <= test.event && p.to > test.event)?.name).toBe('Plan');
      expect(exit).toEqual({ line: 98, event: test.call.end, code: 'return -1;' });
      expect(test.call.end).toBeGreaterThan(test.event);
      expect(returnAfter(evidence.reverse, a.run)).toBeUndefined();
      const cut = { ...b.run, trace: { ...b.run.trace, completeUntil: test.call.end } };
      expect(returnAfter(test, cut)).toBeUndefined();
    });

    it('uses the same ID index in reverse to get 33 different orders without skipping any', async () => {
      const { execute } = engine();
      const original = await execute(limit, 0);
      const reverse = await execute(limit, 1, newestFirst);
      expect(variantOf('limit', 1, newestFirst)).toBeUndefined();
      expect(workOf(reverse.run)).toMatchObject({ method: 'ID index', checked: 33, returned: 33 });
      expect(scans(reverse.run)[0]?.['Scan Direction']).toBe('Backward');
      expect(Run.rows(original.run)[0]?.[0]).toBe('98560');
      expect(Run.rows(reverse.run)[0]?.[0]).toBe('100000');
    });

    it('shows the actual work even when just one order is requested', async () => {
      const { execute } = engine();
      const one = await execute(limit, 1, liveLimit(1));
      expect(workOf(one.run)).toMatchObject({ checked: 98560, returned: 1, method: 'ID index' });
      const decision = await decisionOf(source, files.atlas, one.run);
      expect(choiceOf(decision)).toMatchObject({ line: 211, left: '60.0625', right: '3.10174' });
    });

    it('shows the 21st row and derives page overlap from actual result IDs', async () => {
      const { execute } = engine();
      const a = await execute(pages, 0);
      const b = await execute(pages, 1);
      expect((await inspect(pages, a)).value).toBe('21 > 20 is true');
      expect((await inspect(pages, b)).value).toBe('21 > 40 is false');
      expect(repeatedIds(a, b).size).toBe(8);
      const stableA = await execute(pages, 0, pageSql(0, true));
      const stableB = await execute(pages, 1, pageSql(1, true));
      expect(repeatedIds(stableA, stableB).size).toBe(0);
    });

    it('times and records the fifth and sixth executions after the same histories', async () => {
      const { execute, history } = engine();
      const a = await execute(sixth, 0);
      const b = await execute(sixth, 1);
      expect(history.map((group) => group.length)).toEqual([6, 6, 7, 7]);
      expect(history[0]).toEqual(history[1]);
      expect(history[2]).toEqual(history[3]);
      expect((await inspect(sixth, a)).value).toBe('4 < 5 is true');
      expect((await inspect(sixth, b)).value).toBe('5 < 5 is false');
      expect([workOf(a.run).checked, workOf(b.run).checked]).toEqual([0, 100000]);
      expect(b.timing?.samples).toBe(1);
    });

    it('runs a writable script once, follows table changes, and opens every recorded function', async () => {
      const { execute, lab, history } = engine();
      expect(await catalog(lab, empty)).toEqual([]);
      const created = await execute(sandbox, 0, emptySQL[0]);
      expect(created.timing).toBeUndefined();
      expect(created.statements).toBe(3);
      expect(history[0]?.filter((sql) => sql.startsWith('INSERT')).length).toBe(1);
      const tables = await catalog(lab, empty);
      expect(tables[0]?.name).toBe('notes');
      expect(tables[0]?.columns[0]?.key).toBe('primary key');
      expect(tables[0] && selectFrom(tables[0])).toContain('"public"."notes"');
      const next = await execute(sandbox, 1, emptySQL[1]);
      expect(Run.rows(next.run)).toEqual([['2', 'Postgres']]);
      const directory = directoryOf(files.atlas, next.run.trace);
      expect(directory.list.length).toBeGreaterThan(200);
      expect(directory.list.length).toBe(next.run.totals.functions);
      expect(directory.list.reduce((sum, entry) => sum + entry.count, 0)).toBe(
        next.run.totals.calls
      );
      await execute(sandbox, 1, 'DROP TABLE notes;');
      expect(await catalog(lab, empty)).toEqual([]);
    });

    it('uses the same sampling method for both sides after an edit', async () => {
      const { execute } = engine();
      const changed = 'SELECT total FROM orders WHERE id = 42;';
      const warm = canWarmPair(lookup, [changed, lookup.sql[1]]);
      expect(warm).toBe(false);
      expect(canWarmPair(lookup, lookup.sql)).toBe(true);
      const a = await execute(lookup, 0, changed, warm);
      const b = await execute(lookup, 1, lookup.sql[1], warm);
      expect(a.timing?.samples).toBe(1);
      expect(b.timing?.samples).toBe(1);
      expect((await inspect(lookup, b)).value).toBe('23 != 1700 is true');
    });

    it('keeps an edited query off a walkthrough that no longer applies', async () => {
      const { execute } = engine();
      const result = await execute(lookup, 0, 'SELECT count(*) FROM orders');
      const { stops } = await tourOf(source, files.atlas, result, 'lookup');
      expect(stops.some((s) => s.label === 'Compare types')).toBe(false);
      expect(Run.rows(result.run)).toEqual([['100000']]);
      expect(result.timing?.samples).toBe(1);
    });

    it('surfaces choose_custom_plan in sixth Splits and resolves line 1227 to call 1', async () => {
      const { execute } = engine();
      const a = await execute(sixth, 0);
      const b = await execute(sixth, 1);
      const diff = await differences(source, files.atlas, [a.run, b.run]);
      expect(diff.branches[0]).toMatchObject({
        name: 'choose_custom_plan',
        file: 'plancache.c',
        line: 1212,
      });
      const event = await eventAt(source, files.atlas, b.run, 'choose_custom_plan:1227');
      expect(event).toBeDefined();
      const frames = b.run.trace.frames;
      const frame = b.run.trace.frameOf[event ?? 0] ?? 0;
      const src = await source.functionSource(frames.functionIndex[frame] ?? 0);
      const call = Call.read(files.atlas, b.run.trace, src, frame);
      expect(call.notes.find((n) => n.event === event)?.text).toContain('2.1305');
    });

    it('computes multi-scan work and tour focus for the already-true self-join', async () => {
      const { execute } = engine();
      const a = await execute(already, 0, already.sql[0], false);
      const b = await execute(already, 1, already.sql[1], false);
      expect(workOf(a.run)).toMatchObject({ checked: 20000, scans: 2, returned: 79 });
      expect(workOf(b.run)).toMatchObject({ checked: 673147, scans: 120, returned: 79 });
      expect(await inspect(already, a)).toEqual({
        line: 3432,
        fn: 'initial_cost_nestloop',
        value: '119 > 1 is true',
      });
      expect(await inspect(already, b)).toEqual({
        line: 3432,
        fn: 'initial_cost_nestloop',
        value: '1 > 1 is false',
      });
    });

    it('resolves story deep links to curated Highlight events rather than earlier unrelated calls', async () => {
      const { execute } = engine();
      const lim34 = await execute(limit, 1);
      const limTour = await tourOf(source, files.atlas, lim34, 'limit');

      const limEvent = await resolveTarget(
        source,
        files.atlas,
        lim34,
        'limit',
        'compare_path_costs_fuzzily:199'
      );

      const limStop = limTour.stops.find((s) => s.event === limEvent);
      expect(limStop?.label).toBe('Compare the costs');
      expect(limStop?.value).toContain('94.7626 > 94.7366 is true');

      const p2 = await execute(pages, 1);
      const pagesTour = await tourOf(source, files.atlas, p2, 'pages');

      const pagesEvent = await resolveTarget(
        source,
        files.atlas,
        p2,
        'pages',
        'tuplesort_puttuple_common:1139'
      );

      const pagesStop = pagesTour.stops.find((s) => s.event === pagesEvent);
      expect(pagesStop?.label).toBe('Check the 21st row');
      expect(pagesStop?.value).toBe('21 > 40 is false');
    });
  }
);
