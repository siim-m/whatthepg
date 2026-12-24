import type * as Atlas from '@wyq/trace/Atlas';
import * as Format from '#lib/figures/Format.ts';
import * as Look from '#lib/run/Look.ts';
import * as Run from '#lib/run/Run.ts';

/** What the run itself has to say about the numbers in the text. */
export interface Facts {
  readonly tableRows: number;
  readonly tablePrice: number;
  readonly indexPrice: number;
}

export const factsOf = (atlas: Atlas.Atlas, run: Run.Run): Facts => {
  const paths = Run.paths(atlas, run);

  const priceOf = (node: string): number =>
    paths.find((path) => path.node === node)?.total ?? Number.NaN;

  const [[tableRows] = [Number.NaN]] = Look.comparisonsIn(atlas, run.trace, 'var_eq_const');

  return { tableRows, tablePrice: priceOf('T_SeqScan'), indexPrice: priceOf('T_IndexScan') };
};

/** A stop on the way of one lookup: a line of C, in the call where the query reached it. */
export interface Step {
  readonly title: string;
  readonly text: (facts: Facts) => string;
  readonly functionName: string;
  readonly line: number;
  readonly before: number;
  readonly after: number;
}

/** The way of `SELECT * FROM orders WHERE id = 42`, one stop for each thing that has to happen. */
export const steps: ReadonlyArray<Step> = [
  {
    title: 'Read the letters',
    text: () =>
      'Your query arrives as plain text. A scanner cuts it into words, and this line turns the characters “42” into a number. 42.0 never came here. The dot made it match another rule of the scanner, the one for decimals.',
    functionName: 'process_integer_literal',
    line: 11668,
    before: 0,
    after: 8,
  },
  {
    title: 'Find out what “orders” is',
    text: () =>
      'To Postgres a table’s name is a string to look up. The answer is in its own catalog tables, and after the first time also in a cache in memory, which is where this run found it. What comes back is a number, the OID, and the table goes by that from here on.',
    functionName: 'relation_openrv_extended',
    line: 186,
    before: 1,
    after: 7,
  },
  {
    title: 'Guess how many rows will match',
    text: ({ tableRows }) =>
      `Planning runs on guesses. The primary key says that ids are unique, so this guess is easy: one row in ${Format.count(tableRows)}.`,
    functionName: 'var_eq_const',
    line: 405,
    before: 2,
    after: 1,
  },
  {
    title: 'Put a price on using the index',
    text: ({ indexPrice }) =>
      `Every way to get the rows gets a price in made-up units, where reading one page in order costs 1. Going through the index comes to ${indexPrice.toFixed(2)}. Most of that is for two pages read out of order, at 4 each.`,
    functionName: 'cost_index',
    line: 819,
    before: 3,
    after: 1,
  },
  {
    title: 'Keep the cheaper plan',
    text: ({ tablePrice, indexPrice }) =>
      `Reading the whole table was priced first, at ${Format.count(tablePrice)}. The index plan comes in at ${indexPrice.toFixed(2)}, so the first one is dropped. The code allows 1% of slack, so that it doesn’t have to keep two plans of nearly the same price.`,
    functionName: 'compare_path_costs_fuzzily',
    line: 211,
    before: 0,
    after: 11,
  },
  {
    title: 'Search inside the index',
    text: () =>
      'The index is a tree of sorted pages. On each page Postgres looks at the entry in the middle, drops the half that can’t hold 42, and repeats until one place is left. The bars are the ranges it went through.',
    functionName: '_bt_binsrch',
    line: 394,
    before: 2,
    after: 10,
  },
  {
    title: 'Check that you may see the row',
    text: () =>
      'The index only says where in the table the row is. Another transaction could have deleted the row, or not have finished adding it, so Postgres checks whether it exists for you before handing it over.',
    functionName: 'HeapTupleSatisfiesMVCC',
    line: 1028,
    before: 10,
    after: 1,
  },
  {
    title: 'Send it back',
    text: () =>
      'Each value is written out as text and put in a message to your program. Then the server goes back to waiting.',
    functionName: 'printtup',
    line: 361,
    before: 5,
    after: 2,
  },
];

export interface Stop {
  readonly frame: number;
  readonly functionIndex: number;
}

/** Finds the call that a step talks about. */
export const locate = (atlas: Atlas.Atlas, run: Run.Run, step: Step): Stop | undefined => {
  const frame = Look.framesOf(atlas, run.trace, step.functionName)[0];

  return frame === undefined
    ? undefined
    : { frame, functionIndex: run.trace.frames.functionIndex[frame] ?? 0 };
};
