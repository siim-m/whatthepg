import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as NodeServer from '@wyq/engine/runtime/NodeServer';
import { describe, expect, it } from 'vitest';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
import * as Look from '#lib/run/Look.ts';
import * as Recording from '#lib/run/Recording.ts';
import * as Run from '#lib/run/Run.ts';
import * as Call from './Call.ts';
import { factsOf, locate, steps } from './Steps.ts';

const file = new URL('../../../static/recordings/lookup.bin.gz', import.meta.url);

const read = () => {
  const { atlas, detailOf, sourceOf } = NodeServer.openAtlas();

  const [whole, decimal] = Recording.decode(new Uint8Array(gunzipSync(readFileSync(file)))).map(
    (parts) => Run.make(atlas, { ...parts, isLive: false })
  );

  if (whole === undefined || decimal === undefined) throw new Error('The recording is incomplete');

  const callOf = (frame: number): Call.Call => {
    const functionIndex = whole.trace.frames.functionIndex[frame] ?? 0;
    const detail = detailOf(functionIndex);

    if (detail === undefined) throw new Error(`The atlas has no function ${functionIndex}`);

    const source: FunctionSource = {
      functionIndex,
      path: '',
      isGenerated: false,
      detail,
      lines: sourceOf(functionIndex),
    };

    return Call.read(atlas, whole.trace, source, frame);
  };

  const callAt = (functionName: string): Call.Call => {
    const step = steps.find((candidate) => candidate.functionName === functionName);
    const stop = step === undefined ? undefined : locate(atlas, whole, step);

    if (stop === undefined) throw new Error(`The run never called ${functionName}`);

    return callOf(stop.frame);
  };

  const timesCalled = (run: Run.Run, name: string): number => Look.callsOf(atlas, run.trace, name);

  return { atlas, whole, decimal, callOf, callAt, timesCalled };
};

let known: ReturnType<typeof read> | undefined;

const recorded = (): ReturnType<typeof read> => {
  known ??= read();

  return known;
};

describe.skipIf(!existsSync(file))('the journey’s claims', () => {
  it('every stop is at a line that the query ran', () => {
    for (const step of steps) {
      const call = recorded().callAt(step.functionName);
      const [excerptStart, excerptEnd] = [step.line - step.before, step.line + step.after];
      const nearest = Call.momentAt(call, Call.lastEventAt(call, step.line) ?? 0).line;

      expect(excerptStart, step.title).toBeGreaterThanOrEqual(call.source.detail.line);
      expect(excerptEnd, step.title).toBeLessThanOrEqual(call.source.detail.end);
      expect(nearest, step.title).toBeGreaterThanOrEqual(excerptStart);
      expect(nearest, step.title).toBeLessThanOrEqual(step.line);
    }
  });

  it('42 becomes a number where the first stop says, and 42.0 never gets there', () => {
    const { decimal, callAt, timesCalled } = recorded();
    const call = callAt('process_integer_literal');

    expect(call.notes.map(({ text }) => text)).toContain('val = 42');
    expect(timesCalled(decimal, 'process_integer_literal')).toBe(0);
  });

  it('the table’s name is found in the cache', () => {
    const { whole, timesCalled } = recorded();

    expect(timesCalled(whole, 'SearchCatCacheMiss')).toBe(0);
    expect(timesCalled(whole, 'systable_beginscan')).toBe(0);
  });

  it('two pages at 4 each are most of the price of the index', () => {
    const { atlas, whole } = recorded();
    const { indexPrice, tablePrice, tableRows } = factsOf(atlas, whole);

    expect(indexPrice).toBeGreaterThan(8);
    expect(indexPrice).toBeLessThan(9);
    expect(tablePrice).toBeGreaterThan(indexPrice * 100);
    expect(tableRows).toBe(100_000);
  });

  it('the whole table is priced first, and dropped for the index', () => {
    const { atlas, whole } = recorded();
    const [first, second] = Run.paths(atlas, whole);

    expect(first).toMatchObject({ node: 'T_SeqScan', replacedBy: 1 });
    expect(second).toMatchObject({ node: 'T_IndexScan', isCheapest: true });
  });

  it('the index is searched twice, on its top page and on the page that has 42', () => {
    const { whole, timesCalled } = recorded();

    expect(timesCalled(whole, '_bt_binsrch')).toBe(2);
  });

  it('a call ends at the return that it ran, with what it gave back', () => {
    const { atlas, whole, callOf } = recorded();
    const [, frame = 0] = Look.framesOf(atlas, whole.trace, '_bt_binsrch');
    const call = callOf(frame);
    const { line, values } = Call.momentAt(call, call.end);

    expect(call.source.lines[line - 1]?.trim()).toMatch(/^return\b/u);
    expect(values.get(line)).toMatch(/^returns \d+$/u);
  });

  it('values are those of the moment, and not of the end', () => {
    const call = recorded().callAt('_bt_binsrch');
    const middle = call.notes.find(({ text }) => text.startsWith('mid = '));
    const { line, values } = Call.momentAt(call, middle?.event ?? 0);

    expect(line).toBe(middle?.line);
    expect(values.get(line)).toBe(middle?.text);
    expect(Call.momentAt(call, call.end).values.get(line)).not.toBe(middle?.text);
  });
});
