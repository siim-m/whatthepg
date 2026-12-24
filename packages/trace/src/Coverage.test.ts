import { expect, it } from 'vitest';
import type * as Atlas from './Atlas.ts';
import * as Coverage from './Coverage.ts';

const detailOf = (regions: Atlas.FunctionDetail['regions']): Atlas.FunctionDetail => ({
  name: 'test',
  line: 1,
  end: 10,
  regions,
  branches: [],
  values: [],
  comparisons: [],
});

const hits = (region: number): number => (region === 0 ? 5 : 0);

it('counts a line with a macro by the code on it, whatever ran inside the macro', () => {
  const lines = Coverage.lineHits(
    detailOf([
      ['Code', 1, 1, 10, 2, [0]],
      ['Code', 3, 2, 3, 2, [1]],
      ['Code', 3, 2, 3, 29, [0]],
    ]),
    hits
  );

  expect(lines.get(3)).toBe(5);
});

it('counts the first line after a gap by what surrounds it', () => {
  const lines = Coverage.lineHits(
    detailOf([
      ['Code', 1, 1, 10, 2, [0]],
      ['Code', 3, 4, 4, 5, [1]],
      ['Gap', 4, 5, 6, 3, [1]],
    ]),
    hits
  );

  expect([4, 5, 6].map((line) => lines.get(line))).toEqual([0, 0, 5]);
});
