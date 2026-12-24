import * as HashMap from 'effect/HashMap';
import * as Option from 'effect/Option';
import type { Order, Person } from './NextPage.ts';

/** Someone going through the list from page 1 on, under one ORDER BY. */
export interface Visit {
  readonly order: Order;
  /** Whether every page so far came from the Postgres in this tab, and not from the recording. */
  readonly isLive: boolean;
  /** The page they are on; 0 before the first one came. */
  readonly page: number;
  readonly rows: ReadonlyArray<Person>;
  /** The pages that each person was on so far, by id. */
  readonly pagesOf: HashMap.HashMap<number, ReadonlyArray<number>>;
}

export const begin = (order: Order, isLive: boolean): Visit => ({
  order,
  isLive,
  page: 0,
  rows: [],
  pagesOf: HashMap.empty(),
});

/** Goes on to the next page, which shows these rows. */
export const turn = (visit: Visit, rows: ReadonlyArray<Person>): Visit => {
  const page = visit.page + 1;

  return {
    ...visit,
    page,
    rows,
    pagesOf: HashMap.mutate(visit.pagesOf, (pagesOf) => {
      for (const [id] of rows) {
        HashMap.modifyAt(pagesOf, id, (pages) =>
          Option.some([...Option.getOrElse(pages, () => []), page])
        );
      }
    }),
  };
};

export const pagesOf = (visit: Visit, id: number): ReadonlyArray<number> =>
  Option.getOrElse(HashMap.get(visit.pagesOf, id), () => []);

/** How many different people were on the pages so far. */
export const peopleSeen = (visit: Visit): number => HashMap.size(visit.pagesOf);
