import * as Schema from 'effect/Schema';
import * as Run from '#lib/run/Run.ts';
import * as AlreadyTrue from './AlreadyTrue.ts';
import * as Breeding from './Breeding.ts';
import * as LimitCliff from './LimitCliff.ts';
import type * as NextPage from './NextPage.ts';
import * as OneLetter from './OneLetter.ts';
import * as SixthRun from './SixthRun.ts';
import type * as TrashDay from './TrashDay.ts';

/** What a road sign says about a run. */
export const Trip = Schema.Struct({
  milliseconds: Schema.Finite,
  pages: Schema.Int,
  calls: Schema.Int,
  events: Schema.Int,
});

export type Trip = typeof Trip.Type;

export const tripOf = (run: Run.Run): Trip => ({
  milliseconds: run.milliseconds,
  pages: Run.pages(run),
  calls: run.totals.calls,
  events: run.trace.eventCount,
});

/** Every number that the article's text mentions, as measured when the site was built. */
export const Summary = Schema.Struct({
  sourceLines: Schema.Int,
  sites: Schema.Int,
  lookup: Schema.Struct({ whole: Trip, decimal: Trip }),
  limit: LimitCliff.Facts,
  pages: Schema.Struct({
    users: Schema.Int,
    neverShown: Schema.Int,
    /** The user who turns up most often, and on how many pages. */
    mostShown: Schema.Struct({ id: Schema.Int, times: Schema.Int }),
    repeatsOnSecond: Schema.Int,
    /** The first page on which the shuffling stops. */
    firstSteady: Schema.Int,
  }),
  sixth: SixthRun.Facts,
  already: AlreadyTrue.Facts,
  letters: Schema.Struct({
    lastWhole: Schema.Int,
    before: OneLetter.Point,
    after: OneLetter.Point,
    randomAfter: OneLetter.Point,
    pagesSearched: OneLetter.Facts.fields.pagesSearched,
  }),
  trash: Schema.Struct({
    updates: Schema.Int,
    freeBefore: Schema.Int,
    freeAfter: Schema.Int,
    limit: Schema.Int,
  }),
  breeding: Breeding.Facts,
});

export type Summary = typeof Summary.Type;

const firstPageAfterTheLastRepeat = (pages: NextPage.Walk['pages']): number => {
  const seen = new Set<number>();

  for (let page = pages.length; page > 0; page -= 1) {
    const ids = pages[page - 1] ?? [];

    if (ids.some((id) => seen.has(id))) return page + 1;

    for (const id of ids) seen.add(id);
  }

  return 1;
};

export const summarizePages = ({ users, country: { pages } }: NextPage.Facts): Summary['pages'] => {
  const times = new Map<number, number>();

  for (const id of pages.flat()) times.set(id, (times.get(id) ?? 0) + 1);

  const [id, most] = [...times].reduce((one, other) => (other[1] > one[1] ? other : one));
  const first = new Set(pages[0]);

  return {
    users,
    neverShown: users - times.size,
    mostShown: { id, times: most },
    repeatsOnSecond: (pages[1] ?? []).filter((candidate) => first.has(candidate)).length,
    firstSteady: firstPageAfterTheLastRepeat(pages),
  };
};

const pointOf = (
  { points }: OneLetter.Facts,
  length: number,
  content: OneLetter.Content
): OneLetter.Point => {
  const found = points.find((point) => point.length === length && point.content === content);

  if (found === undefined) throw new Error(`Nothing was measured at ${length} letters`);

  return found;
};

export const summarizeLetters = (facts: OneLetter.Facts): Summary['letters'] => ({
  lastWhole: facts.lastWhole,
  before: pointOf(facts, facts.lastWhole, 'repeated'),
  after: pointOf(facts, facts.lastWhole + 1, 'repeated'),
  randomAfter: pointOf(facts, facts.lastWhole + 1, 'random'),
  pagesSearched: facts.pagesSearched,
});

export const summarizeTrash = ({ steps }: TrashDay.Facts): Summary['trash'] => {
  const reads = steps.filter(({ kind }) => kind === 'Select');
  const [before, after] = reads.slice(-2);

  return {
    updates: after?.updates ?? 0,
    freeBefore: before?.free ?? 0,
    freeAfter: after?.free ?? 0,
    limit: after?.limit ?? 0,
  };
};
