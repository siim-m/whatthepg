import { existsSync, readFileSync } from 'node:fs';
import * as Schema from 'effect/Schema';
import { describe, expect, it } from 'vitest';
import { Summary } from './Summary.ts';

const file = new URL('../../../static/recordings/summary.json', import.meta.url);

describe.skipIf(!existsSync(file))('the article’s claims', () => {
  const read = (): Summary =>
    Schema.decodeSync(Schema.fromJsonString(Summary))(readFileSync(file, 'utf8'));

  it('one more row makes the LIMIT query faster', () => {
    const { points, lastSlow } = read().limit;
    const [slow, fast] = [points[lastSlow - 1], points[lastSlow]];

    expect(slow?.rowsRead).toBeGreaterThan(90_000);
    expect(fast?.rowsRead).toBeLessThan(2000);
    expect(slow?.milliseconds).toBeGreaterThan((fast?.milliseconds ?? 0) * 5);
  });

  it('most of page 2 was on page 1, and the shuffling ends halfway', () => {
    const { pages } = read();

    expect(pages.repeatsOnSecond).toBe(8);
    expect(pages.neverShown).toBeGreaterThan(2000);
    expect(pages.firstSteady).toBe(500);
  });

  it('the sixth run is the first slow one', () => {
    const { executions } = read().sixth;

    expect(executions.findIndex(({ pages }) => pages > 1000)).toBe(5);
    expect(executions.map(({ counter }) => counter)).toEqual([0, 1, 2, 3, 4, 5, 5, 5]);
  });

  it('the extra condition returns the same rows from a worse plan, until enough people sign up', () => {
    const { measured } = read().already;
    const [without, withCondition] = measured;
    const cured = measured.find(({ hasCondition, expected }) => hasCondition && expected > 1);

    expect(withCondition?.rows).toBe(without?.rows);
    expect(withCondition?.expected).toBe(1);
    expect(withCondition?.actual).toBe(without?.actual);
    expect(withCondition?.calls).toBeGreaterThan((without?.calls ?? 0) * 20);
    expect(cured?.calls).toBeLessThan((withCondition?.calls ?? 0) / 20);
  });

  it('a letter more makes the table smaller, and moves random text out of it', () => {
    const { before, after, randomAfter } = read().letters;

    expect(before.pages).toBeGreaterThan(after.pages * 20);
    expect(after.sidePages).toBe(0);
    expect(randomAfter.sidePages).toBeGreaterThan(before.pages);
  });

  it('the page is cleaned as soon as less than a tenth is free, and not one byte before', () => {
    const { freeBefore, freeAfter, limit } = read().trash;

    expect(limit).toBe(Math.floor(8192 / 10));
    expect(freeBefore).toBe(limit + 1);
    expect(freeAfter).toBeLessThan(limit);
  });

  it('twelve tables are bred, slower and worse than searched', () => {
    const { points, threshold, searchedCost } = read().breeding;
    const [searched, bred] = [points[threshold - 3], points[threshold - 2]];

    expect(threshold).toBe(12);
    expect(bred?.isBred).toBe(true);
    expect(bred?.milliseconds).toBeGreaterThan((searched?.milliseconds ?? 0) * 5);
    expect(bred?.cost).toBeGreaterThan(searchedCost);
  });
});
