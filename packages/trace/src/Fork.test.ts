import { describe, expect, it } from 'vitest';
import * as Atlas from './Atlas.ts';
import * as Fork from './Fork.ts';
import * as Trace from './Trace.ts';

const firstSite = 16;

const atlas = Atlas.make({
  postgres: 'test',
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

const traceOf = (words: ReadonlyArray<number>): Trace.Trace =>
  Trace.decode(atlas, Uint32Array.from(words), new Uint32Array(atlas.siteCount));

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

  it('marks the calls that both runs made', () => {
    const { shared } = Fork.compare(atlas, throughIndex, throughTable);

    expect([...shared[0]]).toEqual([1, 0]);
    expect([...shared[1]]).toEqual([1, 0]);
  });

  it('lines up later steps after one run does something extra', () => {
    const once = traceOf([run.enter, run.region(1), run.region(3), run.exit]);
    const twice = traceOf([run.enter, run.region(1), run.region(1), run.region(3), run.exit]);
    const { forks } = Fork.compare(atlas, once, twice);

    expect(forks).toHaveLength(1);
    expect(forks[0]?.detour).toEqual([0, 1]);
  });
});

describe('decode', () => {
  it('nests calls and closes those that an error jumped out of', () => {
    const unwound = 3;

    const trace = traceOf([
      run.enter,
      index.enter,
      table.enter,
      unwound,
      2,
      run.region(1),
      run.exit,
    ]);

    expect([...trace.frames.parent]).toEqual([-1, 0, 1]);
    expect([...trace.frames.depth]).toEqual([0, 1, 2]);
    expect(trace.frameOf[4]).toBe(0);
  });

  it('counts the calls that the recorder left out against their caller', () => {
    const skipped = 1;
    const trace = traceOf([run.enter, index.enter, index.exit, skipped, 975, run.exit]);

    expect(trace.frames.skipped[0]).toBe(975);
  });
});
