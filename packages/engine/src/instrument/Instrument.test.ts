import { readFileSync } from 'node:fs';
import * as Coverage from '@wyq/trace/Coverage';
import { describe, expect, it } from 'vitest';
import * as Instrument from './Instrument.ts';

const fixture = (name: string): string =>
  readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');

const source = fixture('branches.c').split('\n');

const lineOf = (text: string): number => source.findIndex((line) => line.includes(text)) + 1;

const unit = Instrument.instrument(fixture('branches.ll'), {
  detailOf: () => 'Everything',
  sourceLines: () => source,
  probes: new Map([['judge', { before: true, after: true }]]),
});

const judge = unit.functions.find(({ name }) => name === 'judge');

describe('instrument', () => {
  it('finds public and private functions with the line they are on', () => {
    expect(unit.functions.map(({ name, line }) => [name, line])).toEqual(
      expect.arrayContaining([
        ['judge', lineOf('judge(int')],
        ['double_it', lineOf('double_it(int')],
      ])
    );
  });

  it('takes out everything of clang’s own coverage', () => {
    expect(unit.ir).not.toMatch(/@llvm\.instrprof|@__covrec_|@__llvm_coverage_/u);
  });

  it('gives each site one place in the unit, with none left over', () => {
    const used = new Set([...unit.ir.matchAll(/wyq:(\d+)/gu)].map((match) => Number(match[1])));

    expect(used.size).toBe(unit.siteCount);
    expect(Math.max(...used)).toBe(unit.siteCount - 1);
  });

  it('names values as the source does, with the type and place of each', () => {
    const named = judge?.values.map(({ name, type, line, isParameter }) => ({
      name,
      type,
      line,
      isParameter,
    }));

    expect(named).toEqual(
      expect.arrayContaining([
        { name: 'cost', type: 'double', line: lineOf('judge(int'), isParameter: true },
        { name: 'amount', type: 'Amount', line: lineOf('amount = MANY'), isParameter: false },
        { name: 'total', type: 'double', line: lineOf('total += cost'), isParameter: false },
      ])
    );
    expect(unit.enums.get('Amount')).toEqual([
      [0, 'FEW'],
      [1, 'MANY'],
    ]);
  });

  it('logs both sides of comparisons between numbers', () => {
    expect(judge?.comparisons.map(({ line }) => line)).toEqual(
      expect.arrayContaining([lineOf('count < 0'), lineOf('count > LIMIT'), lineOf('i < count')])
    );
  });

  it('calls probes with the function’s own arguments, and its result afterwards', () => {
    expect(unit.ir).toContain('call void @wyq_before_judge(i32 %count, double %cost)');
    expect(unit.ir).toMatch(/call void @wyq_after_judge\(double %\S+, i32 %count, double %cost\)/u);
  });

  it('counts a branch by the regions on either side of it', () => {
    const file = judge?.coverage.files[judge.coverage.mainFile];
    const branch = file?.branches.find(({ start }) => start.line === lineOf('count > LIMIT'));

    const hits: Coverage.RegionHits = (region) =>
      region === 0 ? 10 : branch?.whenTrue.includes(region) === true ? 3 : 0;

    expect(Coverage.evaluate(branch?.whenTrue ?? [], hits)).toBe(3);
    expect(Coverage.evaluate(branch?.whenFalse ?? [], hits)).toBe(7);
  });
});
