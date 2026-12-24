import { expect, it } from 'vitest';
import * as Visit from './Visit.ts';

const person = (id: number) => [id, 'Grace Hopper', 'Canada'] as const;

it('remembers every page that somebody was on, and leaves earlier visits as they were', () => {
  const first = Visit.turn(Visit.begin('country', true), [person(1), person(2)]);
  const second = Visit.turn(first, [person(2), person(3)]);

  expect(second.page).toBe(2);
  expect(Visit.pagesOf(second, 2)).toEqual([1, 2]);
  expect(Visit.pagesOf(second, 4)).toEqual([]);
  expect(Visit.peopleSeen(second)).toBe(3);
  expect(Visit.pagesOf(first, 2)).toEqual([1]);
});
