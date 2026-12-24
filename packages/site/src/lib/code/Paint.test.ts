import type * as Atlas from '@wyq/trace/Atlas';
import { describe, expect, it } from 'vitest';
import * as Paint from './Paint.ts';

const lines = [
  'static int',
  'pick(int a)',
  '{',
  '\tif (a > 0)\t\t/* a "quoted" word',
  '\t\t\t\t\t * and a second line */',
  '\t\treturn 1;',
  '',
  '\tputs("/* no comment");',
  '\treturn 0;',
  '}',
];

const detail: Atlas.FunctionDetail = {
  name: 'pick',
  line: 2,
  end: 10,
  regions: [
    ['Code', 3, 1, 10, 2, [0]],
    ['Code', 6, 3, 6, 11, [1]],
    ['Code', 7, 1, 10, 2, [0, ~1]],
  ],
  branches: [],
  values: [],
  comparisons: [],
};

const returnsOne = (region: number): number => (region <= 1 ? 1 : 0);

const returnsZero = (region: number): number => (region === 0 ? 1 : 0);

const whole = { from: 1, to: lines.length };

const inksOf = (painted: ReadonlyArray<Paint.PaintedLine>): ReadonlyArray<string> =>
  painted.map(({ segments }) =>
    segments.map(({ ink, isComment }) => (isComment ? 'comment' : ink)).join(' ')
  );

describe('paint', () => {
  it('gives each piece of code the ink of the runs that went through it', () => {
    const painted = Paint.paint(detail, lines, [returnsOne, returnsZero], whole);

    expect(inksOf(painted)).toEqual([
      'Both',
      'Both',
      'Both',
      'Both None comment',
      'comment',
      'A',
      '',
      'B',
      'B',
      'B',
    ]);
  });

  it('paints an excerpt as it paints the whole, even one that starts inside a comment', () => {
    const all = Paint.paint(detail, lines, [returnsOne], whole);

    for (let from = 1; from <= lines.length; from += 1) {
      for (let to = from; to <= lines.length; to += 1) {
        expect(Paint.paint(detail, lines, [returnsOne], { from, to })).toEqual(
          all.slice(from - 1, to)
        );
      }
    }
  });

  it('counts tabs as columns, and leaves out the indentation that all lines share', () => {
    const excerpt = { from: 6, to: 9 };
    const shared = Paint.sharedIndent(lines, excerpt);
    const painted = Paint.paint(detail, lines, [returnsOne], excerpt, shared);

    expect(shared).toBe(4);
    expect(painted.map(({ indent }) => indent)).toEqual([4, 0, 0, 0]);
    expect(painted[0]?.segments[0]?.text).toBe('return 1;');
  });
});
