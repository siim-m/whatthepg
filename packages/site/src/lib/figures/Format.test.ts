import { expect, it } from 'vitest';
import * as Format from './Format.ts';

it('rounds times to what a reader takes in, and keeps them on one line', () => {
  const written = [0, 0.515, 0.5, 1.72, 72.3, 2436].map(Format.duration);

  expect(written.map((text) => text.replaceAll('\u00A0', '_'))).toEqual([
    'under 1_ms',
    '0.52_ms',
    '0.5_ms',
    '1.7_ms',
    '72_ms',
    '2.4_s',
  ]);
});

it('keeps the parts of a large count on one line', () => {
  expect(Format.roughly(4_595_093)).toBe('4.6\u00A0million');
});
