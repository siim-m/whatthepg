import { describe, expect, it } from 'vitest';
import * as Shared from './SharedLink.ts';

const queries = { a: "SELECT 'é', '🐘'", b: 'SELECT 1;\n\n-- the second\nSELECT 2' };

describe('a shared link', () => {
  it('gives back the queries that went into it', () => {
    expect(Shared.fromHash(Shared.toHash(queries))).toEqual(queries);
  });

  it.each([')', '.', ',', '>'])('survives a %s that was taken along', (mark) => {
    expect(Shared.fromHash(Shared.toHash(queries) + mark)).toEqual(queries);
  });

  it('survives an = that a program wrote as %3D', () => {
    expect(Shared.fromHash(Shared.toHash(queries).replace('=', '%3D'))).toEqual(queries);
  });

  it.each(['#try=', '#try=e30', `${Shared.toHash(queries).slice(0, 40)}`, '#try=%%%'])(
    'knows that %s is damaged',
    (hash) => {
      expect(Shared.fromHash(hash)).toBe('Damaged');
    }
  );

  it.each(['', '#try', '#limit'])('is not %j', (hash) => {
    expect(Shared.fromHash(hash)).toBeUndefined();
  });
});
