import { readFileSync } from 'node:fs';
import * as Coverage from '@whatthepg/trace/Coverage';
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
    const used = new Set([...unit.ir.matchAll(/wtpg:(\d+)/gu)].map((match) => Number(match[1])));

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
    expect(unit.ir).toContain('call void @wtpg_before_judge(i32 %count, double %cost)');
    expect(unit.ir).toMatch(
      /call void @wtpg_after_judge\(double %\S+, i32 %count, double %cost\)/u
    );
  });

  it('counts a branch by the regions on either side of it', () => {
    const file = judge?.coverage.files[judge.coverage.mainFile];
    const branch = file?.branches.find(({ start }) => start.line === lineOf('count > LIMIT'));

    const hits: Coverage.RegionHits = (region) =>
      region === 0 ? 10 : branch?.whenTrue.includes(region) === true ? 3 : 0;

    expect(Coverage.evaluate(branch?.whenTrue ?? [], hits)).toBe(3);
    expect(Coverage.evaluate(branch?.whenFalse ?? [], hits)).toBe(7);
  });

  const advance = unit.functions.find(({ name }) => name === 'advance');

  it('knows the type of struct members, and names what a ++ writes to', () => {
    expect(advance?.values.map(({ name, type, enumName }) => [name, type, enumName])).toEqual([
      ['last', 'unsigned int', undefined],
      ['direction', 'Direction', 'Direction'],
      ['scan->position', 'int', undefined],
      ['scan->amount', 'Amount', 'Amount'],
      ['scan->block', 'unsigned int', undefined],
      ['scan->direction', 'Direction', 'Direction'],
    ]);
  });

  it('follows pointers, nested structs and arrays to a type, and says so where it can’t', () => {
    const fill = unit.functions.find(({ name }) => name === 'fill');

    expect(fill?.values.map(({ name, type }) => [name, type])).toEqual([
      ['at', 'int'],
      ['local.flags2', 'unsigned short'],
      ['page->header.flags2', 'unsigned short'],
      ['page->next->flags', 'unsigned short'],
      ['page->header.hashes[at]', 'unsigned int'],
      ['*hash', 'unsigned int'],
      ['*hash', 'unsigned int'],
      ['((unsigned int *) raw)[at]', 'unknown'],
    ]);
    expect(fill?.values.slice(1, 7).map(({ site }) => fill.siteKinds[site])).toEqual(
      Array.from({ length: 6 }, () => 'u')
    );
  });

  it('knows the members of unions', () => {
    const scan = unit.functions.find(({ name }) => name === 'scan');

    expect(scan?.values.map(({ name, type }) => [name, type])).toEqual([
      ['value', 'int'],
      ['token->ival', 'int'],
      ['local.ival', 'int'],
    ]);
  });

  it('keeps the sign of values, comparisons and results', () => {
    const kinds = advance?.siteKinds ?? '';

    expect(advance?.values.map(({ site }) => kinds[site]).join('')).toBe('uiiuui');
    expect(advance?.comparisons.map(({ site }) => kinds[site]).join('')).toBe('ckk');
    expect(kinds).toContain('W');
    expect(judge?.siteKinds).toContain('Z');
  });

  it('comes back from an error to the depth at which the function was called', () => {
    expect(unit.ir).toMatch(
      /store volatile i32 (%\S+), ptr %wtpg_depth[^]*load volatile i32, ptr %wtpg_depth[^]*call void @wtpg_setjmp\(i32 %\S+, i32 %\S+\)/u
    );
  });
});

describe('assignmentTarget', () => {
  it.each([
    ['if (++node->position > node->offset)', '++', 'node->position'],
    ['if ((cpy->num_defval = 3) > 0)', '=', 'cpy->num_defval'],
    ['return gfbb->nFileBlocks++;', '++', 'gfbb->nFileBlocks'],
    ['if (x) y = 3;', '=', 'y'],
    ['*total_cost = *startup_cost +', '=', '*total_cost'],
    ['PageGetHeader(page)->pd_lower += 4;', '+=', 'PageGetHeader(page)->pd_lower'],
    ['values[i][j + 1] = 0;', '=', 'values[i][j + 1]'],
    ['if (a == b)', '==', undefined],
  ])('reads %s', (line, operator, target) => {
    expect(Instrument.assignmentTarget(line, line.indexOf(operator) + 1)).toBe(target);
  });
});
