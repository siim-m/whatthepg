import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as Schema from 'effect/Schema';
import { describe, expect, it } from 'vitest';
import * as LimitCliff from './LimitCliff.ts';
import * as NextPage from './NextPage.ts';
import { noteCount, threshold } from './OneLetter.ts';
import { Summary } from './Summary.ts';

const folder = new URL('../../../static/recordings/', import.meta.url);

const file = new URL('summary.json', folder);

describe.skipIf(!existsSync(file))('the article’s claims', () => {
  const read = (): Summary =>
    Schema.decodeSync(Schema.fromJsonString(Summary))(readFileSync(file, 'utf8'));

  it('the decimal lookup reads the whole table and takes many times as long', () => {
    const { whole, decimal } = read().lookup;

    expect(whole.rowsRead).toBe(1);
    expect(decimal.rowsRead).toBe(100_000);
    expect(decimal.milliseconds).toBeGreaterThan(whole.milliseconds * 20);
  });

  it('one more row makes the LIMIT query faster', () => {
    const { points, lastSlow } = read().limit;
    const [slow, fast] = [points[lastSlow - 1], points[lastSlow]];

    expect(slow?.walk).toBeLessThan(slow?.sort ?? 0);
    expect(fast?.walk).toBeGreaterThan((fast?.sort ?? 0) * LimitCliff.fuzz);

    expect(slow?.rowsRead).toBeGreaterThan(90_000);
    expect(fast?.rowsRead).toBeLessThan(2000);
    expect(slow?.milliseconds).toBeGreaterThan((fast?.milliseconds ?? 0) * 5);
  });

  it('most of page 2 was on page 1, and the shuffling ends halfway', () => {
    const { pages } = read();

    expect(pages.repeatsOnSecond).toBe(8);
    expect(pages.neverShown).toBeGreaterThan(2000);
    expect(pages.firstSteady).toBe(500);
    expect(pages.countries).toHaveLength(1);
  });

  it('sorted by country and id, everyone is on exactly one page', () => {
    const packed = readFileSync(new URL('pages.json.gz', folder));

    const { people } = Schema.decodeSync(Schema.fromJsonString(NextPage.Facts))(
      gunzipSync(packed).toString()
    );

    expect(new Set(people.map(([id]) => id)).size).toBe(read().pages.users);
  });

  it('the sixth run is the first slow one, and ANALYZE doesn’t help', () => {
    const { lookup, sixth } = read();
    const { executions, afterAnalyze } = sixth;

    expect(executions.findIndex(({ pages }) => pages > lookup.decimal.pages)).toBe(5);
    expect(afterAnalyze.index).toBe(executions[5]?.index);
    expect(afterAnalyze.pages).toBe(executions[5]?.pages);
    expect(executions.map(({ counter }) => counter)).toEqual([0, 1, 2, 3, 4, 5, 5, 5]);
  });

  it('the extra condition returns the same rows from a worse plan, until enough people sign up', () => {
    const { measured, withStatistics } = read().already;
    const [without, withCondition] = measured;
    const cured = measured.find(({ hasCondition, expected }) => hasCondition && expected > 1);

    expect(withCondition?.rows).toBe(without?.rows);
    expect(withCondition?.expected).toBe(1);
    expect(withCondition?.actual).toBe(without?.actual);
    expect(withCondition?.calls).toBeGreaterThan((without?.calls ?? 0) * 20);
    expect(withCondition?.scans).toBe(1 + (withCondition?.actual ?? 0));
    expect(cured?.expected).toBe(2);
    expect(cured?.calls).toBeLessThan((withCondition?.calls ?? 0) / 20);
    expect(withStatistics.expected).toBe(withStatistics.actual);
    expect(withStatistics.calls).toBeLessThan((withCondition?.calls ?? 0) / 20);
  });

  it('a letter more makes the table smaller, and moves random text out of it', () => {
    const { before, after, randomAfter, pageVisits } = read().letters;

    expect(before.rowBytes).toBe(threshold);
    expect(before.pages).toBeGreaterThan(after.pages * 20);
    expect(after.sidePages).toBe(0);
    expect(randomAfter.pages).toBeLessThan(after.pages);
    expect(randomAfter.sidePages).toBeGreaterThan(before.pages);
    expect(pageVisits.before).toBe(before.pages);
    expect(pageVisits.after).toBe(randomAfter.pages + 3 * noteCount);
  });

  it('the page is cleaned as soon as less than a tenth is free, and not one byte before', () => {
    const { freeBefore, freeAfter, limit } = read().trash;

    expect(limit).toBe(Math.floor(8192 / 10));
    expect(freeBefore).toBe(limit + 1);
    expect(freeAfter).toBeLessThan(limit);
  });

  it('twelve tables are bred, slower and worse than searched', () => {
    const { points, threshold: tables, litters, star } = read().breeding;
    const [searched, bred] = [points[tables - 3], points[tables - 2]];

    expect(tables).toBe(12);
    expect(searched?.isBred).toBe(false);
    expect(bred?.isBred).toBe(true);
    expect(bred?.milliseconds).toBeGreaterThan((searched?.milliseconds ?? 0) * 5);
    expect(bred?.cost).toBeGreaterThan(litters[0]?.searched.cost ?? 0);
    expect(star.searched).toBeGreaterThan(star.bred * 5);
  });

  it('250 random plans, 250 children and the best once more are priced', () => {
    const { points, threshold: tables } = read().breeding;

    expect(points[tables - 2]?.pairs).toBe((250 + 250 + 1) * (tables - 1));
  });
});
