import { describe, expect, it } from 'vitest';
import { excerptAt } from './Excerpt.ts';

describe('the place an error points at', () => {
  it.each([
    ["SELECT * FROM orders\nWHERE statu = 'lost'", 28, 'WHERE ', 'statu', " = 'lost'"],
    ['SELECT o.nope FROM orders o', 8, 'SELECT ', 'o.nope', ' FROM orders o'],
    ['SELECT "No such" FROM orders', 8, 'SELECT ', '"No such"', ' FROM orders'],
    ["SELECT 'é🐘' || nope", 16, "SELECT 'é🐘' || ", 'nope', ''],
    ['SELECT 1 +', 11, 'SELECT 1 +', '', ''],
    ['SELECT 1 +\n', 12, '', '', ''],
    ["SELECT 1 @@@ 'a'", 10, 'SELECT 1 ', '@@@', " 'a'"],
  ])('is found in %j at %i', (sql, position, before, word, after) => {
    expect(excerptAt(sql, position)).toEqual({ before, word, after });
  });

  it('is cut out of long lines', () => {
    const { before, word, after } = excerptAt(`${'x'.repeat(500)} nope ${'y'.repeat(500)}`, 502);

    expect(before).toHaveLength(81);
    expect(word).toBe('nope');
    expect(after).toHaveLength(81);
  });
});
