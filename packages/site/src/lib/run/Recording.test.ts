import { expect, it } from 'vitest';
import * as Recording from './Recording.ts';

it('gives back the runs that were packed, whatever their sizes', () => {
  const runs = [
    {
      sql: 'SELECT 1',
      milliseconds: 1.5,
      plans: ['[{"Plan":{}}]'],
      reply: Uint8Array.of(1, 2, 3),
      counts: Uint32Array.of(0, 7, 0, 9),
      words: Uint32Array.of(16, 17, 4_294_967_295),
    },
    {
      sql: "SELECT 'ÄÖ'",
      milliseconds: 2,
      plans: [],
      reply: Uint8Array.of(5),
      counts: Uint32Array.of(1, 0, 0, 0),
      words: new Uint32Array(),
    },
  ];

  const unpacked = Recording.decode(new Uint8Array(Recording.encode(runs)));

  expect(unpacked).toMatchObject(runs);
});
