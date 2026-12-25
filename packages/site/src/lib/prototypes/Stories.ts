import * as AlreadyTrue from '#lib/chapters/AlreadyTrue.ts';
import * as Breeding from '#lib/chapters/Breeding.ts';
import * as LimitCliff from '#lib/chapters/LimitCliff.ts';
import * as Lookup from '#lib/chapters/Lookup.ts';
import * as NextPage from '#lib/chapters/NextPage.ts';
import * as OneLetter from '#lib/chapters/OneLetter.ts';
import * as SixthRun from '#lib/chapters/SixthRun.ts';
import type { Summary } from '#lib/chapters/Summary.ts';
import * as TrashDay from '#lib/chapters/TrashDay.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import * as Format from '#lib/figures/Format.ts';
import type { Pair } from '#lib/run/Decide.ts';
import { strict } from '#lib/run/Strict.ts';

/** One side of a comparison, as a number to draw and in words. */
export interface Reading {
  readonly label: string;
  readonly value: number;
  readonly text: string;
}

export type Readings = readonly [a: Reading, b: Reading];

/** The line of C where the two sides of a story part. */
export interface Line {
  readonly functionName: string;
  readonly line: number;
  readonly lastLine?: number;
  readonly before: number;
  readonly after: number;
  readonly says: string;
}

/** A surprise told in layers: a question, what happens, why, and the line of C behind it. */
export interface Story {
  readonly id: string;
  readonly title: string;
  readonly setting: string;
  readonly question: string;
  readonly choices: readonly [string, string];
  readonly right: 0 | 1;
  readonly verdict: (readings: Readings) => string;
  /** The query it is about, or the part that matters. */
  readonly query?: string;
  readonly why: ReadonlyArray<string>;
  readonly advice: string;
  /** What the bars stand for. */
  readonly measure: string;
  /** SYNC: packages/site/scripts/Record.ts gives the recordings these names. */
  readonly recording: string;
  readonly labels: readonly [a: string, b: string];
  /** Scripts for a fresh server; the first takes the direct road. */
  readonly sql: readonly [a: string, b: string];
  readonly readings: Readings;
  readonly line: Line;
  /** Measures both sides again in this tab. */
  readonly run: (lab: Lab) => Promise<Readings>;
}

export type { Pair };

const timed = (label: string, milliseconds: number, more = ''): Reading => ({
  label,
  value: milliseconds,
  text: `${Format.duration(milliseconds)}${more}`,
});

const counted = (label: string, value: number, one: string, many: string): Reading => ({
  label,
  value,
  text: Format.plural(value, one, many),
});

const times = (slow: number, fast: number): number => Number((slow / fast).toPrecision(2));

// WARNING: Safari's clock counts whole milliseconds, by which a short query takes none.
export const timesAsLong = ([a, b]: readonly [
  Pick<Reading, 'value'>,
  Pick<Reading, 'value'>,
]): string =>
  a.value < 1 && Number.isInteger(a.value)
    ? `more than ${Format.count(Math.floor(b.value))}`
    : `about ${Format.count(Math.round(times(b.value, a.value)))}`;

// WARNING: V8 runs a slow version of the code until it has compiled a fast one, which a short query shows most.
const warmUps = 8;

const tries = { short: 15, long: 3 };

const limitStory = ({ limit }: Summary): Story => {
  const { lastSlow, points, matches, firstMatch } = limit;
  const labels = [`LIMIT ${lastSlow + 1}`, `LIMIT ${lastSlow}`] as const;
  const [slow, fast] = [points[lastSlow - 1], points[lastSlow]];

  const readingOf = (label: string, point: LimitCliff.Point | undefined): Reading =>
    timed(label, point?.milliseconds ?? 0, `, ${Format.count(point?.rowsRead ?? 0)} orders read`);

  return {
    id: 'limit',
    title: `LIMIT ${lastSlow} is slower than LIMIT ${lastSlow + 1}`,
    setting: `A shop has ${Format.count(limit.orders)} orders. You want a few of those placed since 8 September, sorted by id.`,
    query: `${LimitCliff.sql} LIMIT …`,
    question: 'Which one is faster?',
    choices: [labels[1], labels[0]],
    right: 1,
    verdict: (readings) => `Asking for one row more is ${timesAsLong(readings)} times faster.`,
    why: [
      `For ${lastSlow + 1} rows, Postgres jumps to the ${Format.count(matches)} recent orders and sorts them.`,
      `For ${lastSlow} rows, it reads all orders from the oldest on and hopes to have enough soon. It assumes that recent orders are spread evenly through the table. They are all at the end, so it reads ${Format.count(firstMatch - 1)} orders before the first one it can use.`,
    ],
    advice:
      'If a query with a small LIMIT is slow, see whether a larger LIMIT is faster. Writing ORDER BY id + 0 avoids the trap.',
    measure: 'Time',
    recording: 'limit',
    labels,
    sql: [LimitCliff.sqlFor(lastSlow + 1), LimitCliff.sqlFor(lastSlow)],
    readings: [readingOf(labels[0], fast), readingOf(labels[1], slow)],
    line: {
      functionName: 'compare_path_costs_fuzzily',
      line: 199,
      before: 5,
      after: 11,
      says: 'Postgres puts a price on both ways and compares them. path1 reads from the oldest order on, path2 sorts. The prices cross between these two limits.',
    },
    run: async (lab) => {
      const atlas = await lab.atlas();

      // WARNING: whichever goes first on a new server also reads the catalogs, which would be most of a short query's time.
      await LimitCliff.measureAt(atlas, strict(lab), lastSlow + 1);

      return [
        readingOf(
          labels[0],
          await LimitCliff.measureAt(atlas, strict(lab), lastSlow + 1, tries.short)
        ),
        readingOf(labels[1], await LimitCliff.measureAt(atlas, strict(lab), lastSlow, tries.long)),
      ];
    },
  };
};

const decimalStory = ({ lookup }: Summary): Story => {
  const labels = ['id = 42', 'id = 42.0'] as const;

  return {
    id: 'decimal',
    title: 'One decimal point',
    setting: 'You look up order 42 by its id, which has an index. Then you ask for order 42.0.',
    query: Lookup.decimalSql,
    question: 'How long does 42.0 take?',
    choices: ['About as long as 42', 'More than 50 times as long'],
    right: 1,
    verdict: (readings) => `The decimal point makes it ${timesAsLong(readings)} times slower.`,
    why: [
      'The ids are whole numbers and 42.0 is a decimal. To compare them, Postgres turns every id in the table into a decimal first.',
      'The index holds the ids as whole numbers, so it is of no use for that. Postgres reads the whole table.',
    ],
    advice:
      'Send ids as integers. Some database drivers turn numbers into decimals without telling you.',
    measure: 'Time',
    recording: 'lookup',
    labels,
    sql: [Lookup.sql, Lookup.decimalSql],
    readings: [
      timed(labels[0], lookup.whole.milliseconds, ', 1 order read'),
      timed(
        labels[1],
        lookup.decimal.milliseconds,
        `, ${Format.count(lookup.decimal.rowsRead)} orders read`
      ),
    ],
    line: {
      functionName: 'make_fn_arguments',
      line: 2023,
      before: 6,
      after: 8,
      says: 'Here Postgres compares the type of the column with the type that the comparison needs. 23 stands for integer and 1700 for decimal. If they differ, the column gets converted.',
    },
    run: async (lab) => {
      const timeOf = async (sql: string): Promise<number> =>
        (await strict(lab).run(Lookup.session, sql, { isRecorded: false, warmUps })).milliseconds;

      return [
        timed(labels[0], await timeOf(Lookup.sql), ', 1 order read'),
        timed(
          labels[1],
          await timeOf(Lookup.decimalSql),
          `, ${Format.count(lookup.decimal.rowsRead)} orders read`
        ),
      ];
    },
  };
};

const pagesStory = ({ pages }: Summary): Story => {
  const labels = ['Page 1', 'Page 2'] as const;

  const readingsOf = (repeats: number): Readings => [
    counted('New people on page 2', NextPage.pageSize - repeats, 'person', 'people'),
    counted('People from page 1', repeats, 'person', 'people'),
  ];

  return {
    id: 'pages',
    title: 'Page 2 shows page 1 again',
    setting: 'A list of users is sorted by country, ten to a page. Nobody adds or changes a user.',
    query: NextPage.sqlFor(2, 'country'),
    question: 'You go to page 2. How many of its ten people were already on page 1?',
    choices: [`${pages.repeatsOnSecond} of them`, 'None of them'],
    right: 0,
    verdict: () => `${pages.repeatsOnSecond} of the ten people on page 2 were on page 1.`,
    why: [
      'Everyone on both pages is from the same country, so for Postgres they are all tied. It may return ties in any order.',
      'Page 2 is a new query. For page 1 Postgres keeps the best ten rows, and for page 2 the best twenty, of which it skips ten. The ties fall differently each time.',
    ],
    advice: `Add a unique column: ORDER BY country, id. Without it, ${Format.count(pages.neverShown)} of the ${Format.count(pages.users)} users are on no page at all.`,
    measure: 'Who is on page 2',
    recording: 'pages',
    labels,
    sql: [NextPage.sqlFor(1, 'country'), NextPage.sqlFor(2, 'country')],
    readings: readingsOf(pages.repeatsOnSecond),
    line: {
      functionName: 'tuplesort_puttuple_common',
      line: 1139,
      before: 12,
      after: 14,
      says: 'After collecting twice as many rows as it needs, Postgres stops keeping them all and holds on to the best ones only. That point comes later for page 2.',
    },
    run: async (lab) => {
      const first = await NextPage.ask(lab, 1, 'country');
      const second = await NextPage.ask(lab, 2, 'country');
      const seen = new Set(first.map(([id]) => id));

      return readingsOf(second.filter(([id]) => seen.has(id)).length);
    },
  };
};

const sixthStory = ({ sixth }: Summary): Story => {
  const labels = ['Fifth run', 'Sixth run'] as const;
  const [fifth, next] = [sixth.executions[4], sixth.executions[5]];

  const readingOf = (label: string, run: SixthRun.Execution | undefined): Reading =>
    timed(
      label,
      run?.milliseconds ?? 0,
      `, ${Format.plural(run?.pages ?? 0, 'page', 'pages')} read`
    );

  const script = (runs: number): string =>
    [SixthRun.prepareSql, ...Array.from({ length: runs }, () => SixthRun.sql)].join(';\n');

  return {
    id: 'sixth',
    title: 'The sixth time you run it',
    setting:
      'Your app prepares a statement once and runs it again and again, with the same value and the same data.',
    query: SixthRun.sql,
    question: 'What happens at the sixth run?',
    choices: ['It gets a little faster', 'It gets more than 100 times slower'],
    right: 1,
    verdict: () =>
      `The sixth run reads ${Format.count(next?.pages ?? 0)} pages. The first five read ${Format.count(fifth?.pages ?? 0)} each.`,
    why: [
      'For the first five runs, Postgres makes a plan for your exact value. At the sixth it considers one plan for any value, to save the time that planning takes.',
      'No order has this value, and the general plan assumes that many do. That plan looks cheaper to Postgres, so it stays, however slow it turns out.',
    ],
    advice:
      'If a query is fast in your console and slow in your app, try SET plan_cache_mode = force_custom_plan.',
    measure: 'Time',
    recording: 'sixth',
    labels,
    sql: [script(SixthRun.tries), script(SixthRun.tries + 1)],
    readings: [readingOf(labels[0], fifth), readingOf(labels[1], next)],
    line: {
      functionName: 'choose_custom_plan',
      line: 1212,
      before: 1,
      after: 18,
      says: 'A counter and the number five. The comment above the line calls it arbitrary.',
    },
    run: async (lab) => {
      const atlas = await lab.atlas();
      const runs: Array<SixthRun.Execution> = [];

      await lab.reset(SixthRun.session);
      await SixthRun.warmUp(strict(lab));

      while (runs.length <= SixthRun.tries) {
        runs.push(
          SixthRun.executionOf(atlas, await strict(lab).run(SixthRun.session, SixthRun.sql))
        );
      }

      return [readingOf(labels[0], runs.at(-2)), readingOf(labels[1], runs.at(-1))];
    },
  };
};

const alreadyStory = ({ already }: Summary): Story => {
  const labels = ['City', 'City and country'] as const;

  const [without, withCondition] = [false, true].map((hasCondition) =>
    already.measured.find((one) => one.signUps === 0 && one.hasCondition === hasCondition)
  );

  const readingOf = (label: string, one: AlreadyTrue.Measured | undefined): Reading =>
    timed(
      label,
      one?.milliseconds ?? 0,
      `, users table read ${Format.plural(one?.scans ?? 0, 'time', 'times')}`
    );

  return {
    id: 'already',
    title: 'A condition that was already true',
    setting:
      'A query finds people in Reykjavik who share a name. To be safe, you add AND country = \u2018Iceland\u2019. Everyone in Reykjavik is in Iceland, so the answer stays the same.',
    query: AlreadyTrue.sqlFor(true),
    question: 'What does the extra condition do to the speed?',
    choices: ['It makes the query about 50 times slower', 'Nothing you would notice'],
    right: 0,
    verdict: (readings) => `The extra condition makes it ${timesAsLong(readings)} times slower.`,
    why: [
      'Postgres knows how many users are in Reykjavik and how many are in Iceland. It doesn\u2019t know that they are the same people, so it multiplies the two shares.',
      `It expects ${Format.plural(withCondition?.expected ?? 0, 'person', 'people')} and finds ${Format.count(withCondition?.actual ?? 0)}. The plan that suits one person goes through the table again for each of them.`,
    ],
    advice:
      'Tell Postgres that the columns belong together, with CREATE STATISTICS and then ANALYZE.',
    measure: 'Time',
    recording: 'already',
    labels,
    sql: [AlreadyTrue.sqlFor(false), AlreadyTrue.sqlFor(true)],
    readings: [readingOf(labels[0], without), readingOf(labels[1], withCondition)],
    line: {
      functionName: 'clauselist_selectivity_ext',
      line: 255,
      before: 9,
      after: 5,
      says: 'The share of users that match is multiplied by the share of the next condition, as if one had nothing to do with the other.',
    },
    run: async (lab) => {
      const measure = async (hasCondition: boolean): Promise<AlreadyTrue.Measured> =>
        AlreadyTrue.measuredOf(
          await strict(lab).run(AlreadyTrue.session, AlreadyTrue.sqlFor(hasCondition), {
            warmUps: 1,
          }),
          0,
          hasCondition
        );

      return [
        readingOf(labels[0], await measure(false)),
        readingOf(labels[1], await measure(true)),
      ];
    },
  };
};

const lettersStory = ({ letters }: Summary): Story => {
  const { lastWhole } = letters;

  const labels = [
    `${Format.count(lastWhole)} letters`,
    `${Format.count(lastWhole + 1)} letters`,
  ] as const;

  const readingOf = (label: string, { pages }: Pick<OneLetter.Point, 'pages'>): Reading =>
    counted(label, pages, 'page', 'pages');

  const script = (length: number): string =>
    `CREATE TABLE notes (id integer, body text);\n\n${OneLetter.insertOne(length).replace('one_note', 'notes')}`;

  return {
    id: 'letters',
    title: 'One more letter',
    setting: `A thousand notes of ${Format.count(lastWhole)} letters each fill ${Format.count(letters.before.pages)} pages. The letters are all x. You make every note one letter longer.`,
    question: 'How many pages does the table fill now?',
    choices: [`${Format.count(letters.before.pages + 1)}`, `${Format.count(letters.after.pages)}`],
    right: 1,
    verdict: () =>
      `The table shrinks from ${Format.count(letters.before.pages)} pages to ${Format.count(letters.after.pages)}.`,
    why: [
      'Postgres stores a row as it is while four of them fit on a page. One letter more and they don\u2019t, so it starts to compress.',
      'Two thousand times the letter x compresses to almost nothing. Real text shrinks far less, and often moves to a side table instead.',
    ],
    advice:
      'A table\u2019s size can jump when typical rows pass about 2 kB, and so can the time it takes to search their text.',
    measure: 'Size of the table',
    recording: 'letters',
    labels,
    sql: [script(lastWhole), script(lastWhole + 1)],
    readings: [readingOf(labels[0], letters.before), readingOf(labels[1], letters.after)],
    line: {
      functionName: 'heap_prepare_insert',
      line: 2268,
      before: 8,
      after: 5,
      says: 'The size of the row is compared with the largest that fits on a page four times.',
    },
    run: async (lab) => {
      const atlas = await lab.atlas();

      const measure = (length: number): Promise<OneLetter.Point> =>
        OneLetter.measureAt(atlas, strict(lab), length, 'repeated');

      return [
        readingOf(labels[0], await measure(lastWhole)),
        readingOf(labels[1], await measure(lastWhole + 1)),
      ];
    },
  };
};

const trashStory = ({ trash }: Summary): Story => {
  const labels = [`After ${trash.updates - 1} updates`, `After ${trash.updates} updates`] as const;

  const readingsOf = (before: number, after: number): Readings => [
    counted(labels[0], before, 'free byte, so it only reads', 'free bytes, so it only reads'),
    counted(labels[1], after, 'free byte, so it cleans', 'free bytes, so it cleans'),
  ];

  const script = (updates: number): string =>
    [...Array.from({ length: updates }, () => TrashDay.updateSql), TrashDay.selectSql].join(';\n');

  return {
    id: 'trash',
    title: 'The SELECT that takes out the trash',
    setting:
      'Every UPDATE leaves the old version of the row behind. A plain SELECT then reads that row.',
    query: TrashDay.selectSql,
    question: 'Can the SELECT throw the old versions out?',
    choices: ['Yes, it can', 'No, a SELECT only reads'],
    right: 0,
    verdict: () => `After ${trash.updates} updates, the next SELECT cleans the page.`,
    why: [
      'When a page is nearly full, Postgres has whoever comes by next clean it up, and that can be a SELECT.',
      `Nearly full means that less than a tenth is free. After ${trash.updates - 1} updates there was one byte more than that.`,
    ],
    advice:
      'If a plain SELECT shows up in your monitoring as a write, this may be what it was doing.',
    measure: 'Room left on the page',
    recording: 'trash',
    labels,
    sql: [script(trash.updates - 1), script(trash.updates)],
    readings: readingsOf(trash.freeBefore, trash.freeAfter),
    line: {
      functionName: 'heap_page_prune_opt',
      line: 323,
      before: 8,
      after: 6,
      says: 'The free room on the page is compared with a tenth of the page. If there is less, the query cleans up before it reads.',
    },
    run: async (lab) => {
      const atlas = await lab.atlas();
      const free: Array<number> = [];

      await lab.reset(TrashDay.session);

      for (let updates = 1; updates <= trash.updates; updates += 1) {
        await strict(lab).run(TrashDay.session, TrashDay.updateSql, { isRecorded: false });

        const isLate = updates >= trash.updates - 1;

        const select = await strict(lab).run(TrashDay.session, TrashDay.selectSql, {
          isRecorded: isLate,
        });

        if (isLate) free.push(TrashDay.effectOf(atlas, select).free ?? 0);
      }

      return readingsOf(free[0] ?? 0, free[1] ?? 0);
    },
  };
};

const breedingStory = ({ breeding }: Summary): Story => {
  const { points, threshold } = breeding;
  const labels = [`${threshold - 1} tables`, `${threshold} tables`] as const;
  const at = (tables: number) => points.find((point) => point.tables === tables);

  const readingOf = (label: string, point: Breeding.Point | undefined): Reading =>
    timed(label, point?.milliseconds ?? 0, ' to plan');

  return {
    id: 'breeding',
    title: 'The twelfth table',
    setting: `A query joins ${threshold - 1} tables. Postgres looks for the cheapest order to join them in. You add one more table.`,
    question: `How does Postgres pick the order for ${threshold}?`,
    choices: ['It searches a little longer', 'It breeds random plans with each other'],
    right: 1,
    verdict: (readings) =>
      `From ${threshold} tables on, Postgres breeds a plan. Here planning takes ${timesAsLong(readings)} times as long.`,
    why: [
      `Searching gets out of hand with many tables, so at ${threshold} Postgres stops doing it. It makes 250 random plans, picks good ones as parents and mixes them for 250 generations.`,
      'For tables in a chain, as here, a search would have been quicker. For other shapes breeding is a rescue.',
    ],
    advice:
      'The limit is a setting, geqo_threshold. Raise it if planning a large join takes longer than running it.',
    measure: 'Time to plan',
    recording: 'breeding',
    labels,
    sql: [Breeding.sqlFor(threshold - 1), Breeding.sqlFor(threshold)],
    readings: [readingOf(labels[0], at(threshold - 1)), readingOf(labels[1], at(threshold))],
    line: {
      functionName: 'make_rel_from_joinlist',
      line: 3924,
      before: 14,
      after: 4,
      says: 'The number of tables is compared with the setting. geqo is short for genetic query optimization.',
    },
    run: async (lab) => {
      const atlas = await lab.atlas();

      const measure = async (tables: number): Promise<Breeding.Point> =>
        (await Breeding.measureAt(atlas, strict(lab), tables)).point;

      return [
        readingOf(labels[0], await measure(threshold - 1)),
        readingOf(labels[1], await measure(threshold)),
      ];
    },
  };
};

/** The page's eight surprises, the easiest to picture first. */
export const storiesOf = (summary: Summary): readonly [Story, ...ReadonlyArray<Story>] => [
  limitStory(summary),
  decimalStory(summary),
  pagesStory(summary),
  sixthStory(summary),
  alreadyStory(summary),
  lettersStory(summary),
  trashStory(summary),
  breedingStory(summary),
];
