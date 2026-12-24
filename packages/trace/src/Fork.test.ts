import { describe, expect, it } from 'vitest';
import * as Atlas from './Atlas.ts';
import * as Fork from './Fork.ts';
import * as Trace from './Trace.ts';

const firstSite = 16;

const atlas = Atlas.make({
  firstSite,
  files: [{ path: 'test.c', lines: 100 }],
  names: ['run', 'read_index', 'read_table'],
  fileOf: [0, 0, 0],
  lines: [1, 20, 40],
  ends: [10, 30, 50],
  kinds: ['errrx', 'errrx', 'errrx'],
  enums: {},
});

const sitesOf = (name: string) => {
  const base = atlas.baseOfFunction[atlas.index.names.indexOf(name)] ?? 0;

  return { enter: base, exit: base + 4, region: (at: number) => base + at };
};

const [run, index, table] = [sitesOf('run'), sitesOf('read_index'), sitesOf('read_table')];

// SYNC: packages/engine/c/trace.h reserves these numbers.
const event = { skipped: 1, unwound: 3, resumed: 4, repeated: 5, cut: 6, gap: 7 };

const traceOf = (words: ReadonlyArray<number>, reached: ReadonlyArray<number> = []): Trace.Trace =>
  Trace.decode(
    atlas,
    Uint32Array.from(words),
    Uint32Array.from({ length: atlas.siteCount }, (_, site) => (reached.includes(site) ? 1 : 0))
  );

const throughIndex = traceOf([
  run.enter,
  run.region(1),
  index.enter,
  index.region(1),
  index.exit,
  run.region(3),
  run.exit,
]);

const throughTable = traceOf([
  run.enter,
  run.region(2),
  table.enter,
  table.region(1),
  table.region(2),
  table.exit,
  run.region(3),
  run.exit,
]);

describe('compare', () => {
  it('finds nothing between a run and itself', () => {
    expect(Fork.compare(atlas, throughIndex, throughIndex).forks).toEqual([]);
  });

  it('finds where two runs part and how long each stays away', () => {
    const { forks } = Fork.compare(atlas, throughIndex, throughTable);

    expect(forks).toHaveLength(1);
    expect(forks[0]).toMatchObject({
      functionIndex: 0,
      events: [1, 1],
      next: [run.region(1), run.region(2)],
      detour: [4, 5],
    });
  });

  it('lines up later steps after one run does something extra', () => {
    const once = traceOf([run.enter, run.region(1), run.region(3), run.exit]);
    const twice = traceOf([run.enter, run.region(1), run.region(1), run.region(3), run.exit]);
    const { forks } = Fork.compare(atlas, once, twice);

    expect(forks).toHaveLength(1);
    expect(forks[0]?.detour).toEqual([0, 1]);
  });

  it('tells loops apart that the log cuts short at the same number of rounds', () => {
    const rounds = Array.from({ length: 24 }, () => run.region(2));

    const go = (times: number): Trace.Trace =>
      traceOf([run.enter, ...rounds, event.repeated, run.region(2), times, run.exit]);

    expect(Fork.compare(atlas, go(30), go(30)).forks).toEqual([]);
    expect(Fork.compare(atlas, go(30), go(40)).forks).toMatchObject([
      { kind: 'Rounds', rounds: [30, 40], next: [run.region(2), run.region(2)] },
    ]);
  });

  it('says nothing about what comes after a log ran out of room', () => {
    const cut = traceOf([run.enter, run.region(1), event.cut, 0, run.region(3), run.exit]);
    const { forks, isWhole } = Fork.compare(atlas, throughIndex, cut);

    expect(forks).toEqual([]);
    expect(isWhole).toBe(false);
  });

  it('goes no further in a call once its log misses other calls', () => {
    const gap = traceOf([run.enter, run.region(1), event.gap, 0, run.region(3), run.exit]);
    const { forks, isWhole } = Fork.compare(atlas, gap, throughIndex);

    expect(forks).toEqual([]);
    expect(isWhole).toBe(false);
  });

  it('finds code that only one run ever reached in a repeat that the log leaves out', () => {
    const later = [run.enter, event.resumed, index.enter, index.region(2), index.exit, run.exit];
    const without = [run.enter, run.exit];

    expect(
      Fork.compare(atlas, traceOf(later), traceOf(without, [index.enter])).forks
    ).toMatchObject([{ kind: 'Later', functionIndex: 1, next: [index.region(2), undefined] }]);
    expect(
      Fork.compare(atlas, traceOf(later), traceOf(without, [index.enter, index.region(2)])).forks
    ).toEqual([]);
  });
});

describe('decode', () => {
  it('nests calls and closes those that an error jumped out of', () => {
    const trace = traceOf([
      run.enter,
      index.enter,
      table.enter,
      event.unwound,
      2,
      run.region(1),
      run.exit,
    ]);

    expect([...trace.frames.parent]).toEqual([-1, 0, 1]);
    expect([...trace.frames.depth]).toEqual([0, 1, 2]);
    expect(trace.frameOf[4]).toBe(0);
  });

  it('keeps how often a call ran what the log left out', () => {
    const trace = traceOf([
      run.enter,
      event.skipped,
      975,
      event.repeated,
      run.region(2),
      999,
      run.exit,
    ]);

    expect(trace.repeats.get(0)?.get(run.region(2))).toBe(999);
    expect(trace.eventCount).toBe(4);
  });
});
