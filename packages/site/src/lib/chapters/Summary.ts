import * as Schema from 'effect/Schema';
import * as AlreadyTrue from './AlreadyTrue.ts';
import * as Breeding from './Breeding.ts';
import * as LimitCliff from './LimitCliff.ts';
import * as Lookup from './Lookup.ts';
import type * as NextPage from './NextPage.ts';
import * as OneLetter from './OneLetter.ts';
import * as SixthRun from './SixthRun.ts';
import type * as TrashDay from './TrashDay.ts';

/** Every number that the article's text mentions, as measured when the site was built. */
export const Summary = Schema.Struct({
  sourceLines: Schema.Int,
  sites: Schema.Int,
  lookup: Lookup.Facts,
  limit: LimitCliff.Facts,
  pages: Schema.Struct({
    users: Schema.Int,
    neverShown: Schema.Int,
    /** The user who turns up most often, and on how many pages. */
    mostShown: Schema.Struct({ id: Schema.Int, times: Schema.Int }),
    repeatsOnSecond: Schema.Int,
    /** Where everyone on the first two pages is from. */
    countries: Schema.Array(Schema.String),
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

const firstPageAfterTheLastRepeat = (pages: NextPage.Facts['byCountry']): number => {
  const seen = new Set<number>();

  for (let page = pages.length; page > 0; page -= 1) {
    const ids = pages[page - 1] ?? [];

    if (ids.some((id) => seen.has(id))) return page + 1;

    for (const id of ids) seen.add(id);
  }

  return 1;
};

export const summarizePages = ({ people, byCountry }: NextPage.Facts): Summary['pages'] => {
  const times = new Map<number, number>();

  for (const id of byCountry.flat()) times.set(id, (times.get(id) ?? 0) + 1);

  const [id, most] = [...times].reduce((one, other) => (other[1] > one[1] ? other : one));
  const [first = [], second = []] = byCountry;
  const shown = new Set([...first, ...second]);

  return {
    users: people.length,
    neverShown: people.length - times.size,
    mostShown: { id, times: most },
    repeatsOnSecond: second.filter((candidate) => first.includes(candidate)).length,
    countries: [
      ...new Set(people.flatMap(([person, , country]) => (shown.has(person) ? [country] : []))),
    ],
    firstSteady: firstPageAfterTheLastRepeat(byCountry),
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
