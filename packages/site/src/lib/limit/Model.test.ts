import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as NodeServer from '@wyq/engine/runtime/NodeServer';
import * as Schema from 'effect/Schema';
import { beforeAll, describe, expect, it } from 'vitest';
import { Summary } from '#lib/chapters/Summary.ts';
import { comparisonClip } from '#lib/guide/TraceChart.ts';
import { decode } from '#lib/run/Recording.ts';
import { make, rows } from '#lib/run/Run.ts';
import { budget, elapsed, localTime, openRun, remember, timingBetween } from './History.ts';
import {
  analyze,
  evidenceOf,
  liveLimit,
  loadSaved,
  ms,
  queryLimit,
  sampleOf,
  timeDifference,
  type Sample,
} from './Model.ts';

describe('reporting browser measurements', () => {
  it('subtracts the same rounded times the visitor sees, in either order', () => {
    expect(ms(1.15)).toBe('1.2 ms');
    expect(ms(1.1)).toBe('1.1 ms');
    expect(timeDifference(1.15, 1.1)).toEqual({ faster: 1, delta: 0.1 });
    expect(timeDifference(1.1, 1.15)).toEqual({ faster: 0, delta: 0.1 });
    expect(timeDifference(1.14, 1.11)).toBeUndefined();
    expect(timeDifference(0.09, 0)).toBeUndefined();
    expect(ms(0)).toBe('<0.1 ms');
  });

  it('changes just the LIMIT and keeps unrelated SQL out of the guided tour', () => {
    for (const limit of [1, 32, 33, 34, 35, 80]) expect(queryLimit(liveLimit(limit))).toBe(limit);
    expect(queryLimit(liveLimit(1).replace('placed_at', 'id'))).toBeUndefined();
    expect(queryLimit('SELECT 1; ' + liveLimit(34))).toBeUndefined();
  });
});

const folder = new URL('../../../static/recordings/', import.meta.url);
const file = new URL('limit.bin.gz', folder);
const summary = new URL('summary.json', folder);

describe.skipIf(!existsSync(file) || !existsSync(summary))('saved LIMIT comparison', () => {
  let files: ReturnType<typeof NodeServer.openAtlas>;
  let pair: Awaited<ReturnType<typeof loadSaved>>;
  let shop: Sample;

  beforeAll(async () => {
    files = NodeServer.openAtlas();

    const runs = decode(new Uint8Array(gunzipSync(readFileSync(file)))).map((r) =>
      make(files.atlas, r)
    );

    pair = await loadSaved({ recording: async () => runs });

    const data = Schema.decodeSync(Schema.fromJsonString(Summary))(
      readFileSync(summary, 'utf8')
    ).limit;

    shop = sampleOf(data);
    expect(shop.benchmark).toHaveLength(2);
  });

  it('separates the planner’s estimate, what was read and the earlier benchmark', () => {
    const report = analyze(pair, shop);
    expect(report).toMatchObject({
      classic: true,
      saved: true,
      estimate: 1323,
      expected: 2494,
      first: 98560,
      left: { checked: 98592, returned: 33, method: 'ID index' },
      right: { checked: 1441, returned: 34, method: 'Date index' },
    });
    expect(report.times).toEqual(shop.benchmark);
    const { matches, orders, firstMatch } = shop;
    expect(analyze(pair, { matches, orders, firstMatch }).times).toBeUndefined();
    expect(analyze(pair, { ...shop, matches: 50 })).toMatchObject({
      classic: false,
      times: undefined,
    });
    expect(analyze([pair[1], pair[0]], shop).classic).toBe(false);
  });

  it('extracts the actual three decisions from each saved plan in execution order', async () => {
    const proof = await evidenceOf(
      {
        async functionSource(functionIndex) {
          const detail = files.detailOf(functionIndex);

          if (!detail) throw new Error('Missing function');

          return {
            functionIndex,
            detail,
            lines: files.sourceOf(functionIndex),
            path: 'pathnode.c',
            isGenerated: false,
          };
        },
      },
      files.atlas,
      pair
    );

    if (!proof) throw new Error('Missing recorded comparisons');
    const [left, right] = proof.costs.map(comparisonClip);
    expect(left?.map((c) => [c.line, c.passed, c.dateFirst])).toEqual([
      [199, false, false],
      [211, true, true],
      [215, false, false],
    ]);
    expect(right?.map((c) => [c.line, c.passed, c.dateFirst])).toEqual([
      [199, true, false],
      [203, true, true],
      [97, true, true],
    ]);

    for (const [side, decision] of proof.costs.entries()) {
      const checks = comparisonClip(decision);

      for (const [index, check] of checks.entries()) {
        expect(check.event).toBeGreaterThan(checks[index - 1]?.event ?? -1);
        expect(check.event).toBeLessThan(pair[side]?.run.trace.completeUntil ?? 0);
        expect(check.expression).toContain(check.operator);
        expect(check.expression).toContain('path1');
        expect(check.expression).toContain('path2');
      }
    }

    expect(left?.[0]?.left).toBe('91.9841');
    expect(right?.[0]?.left).toBe('94.7626');
  });

  it('reopens the original events without marking a saved measurement as local', () => {
    const a = remember(pair[0], 1, false);
    const b = remember(pair[1], 2, false);
    expect(localTime(a)).toBeUndefined();
    expect(elapsed(b)).toBe('Saved');
    expect(timingBetween(a, b)).toBeUndefined();
    const restored = openRun(files.atlas, b, 0);

    if (!restored) throw new Error('Could not reopen the saved LIMIT 34');
    expect(restored.side).toBe(0);
    expect(restored.run.isLive).toBe(false);
    expect(restored.run.trace.eventCount).toBe(pair[1].run.trace.eventCount);
    expect(rows(restored.run)).toEqual(rows(pair[1].run));
    expect(restored.sql).toBe(liveLimit(34));
  });

  it('keeps the pinned and newest recordings when space runs out', () => {
    const a = remember(pair[0], 1, false);
    const b = remember(pair[1], 2, false);
    const c = remember(pair[0], 3, false);
    const [newest, old, baseline] = budget([c, b, a], 1, 1);
    expect(newest).toBe(c);
    expect(baseline).toBe(a);
    expect(old?.payload).toBeUndefined();
    expect(old?.work).toEqual(b.work);
    expect(old?.sql).toBe(b.sql);

    if (!old) throw new Error('Lost the whole record');
    expect(openRun(files.atlas, old, 1)).toBeUndefined();
  });
});
