import type * as Atlas from '@wyq/trace/Atlas';
import * as Look from '#lib/run/Look.ts';
import type { Run } from '#lib/run/Run.ts';

/** A stop on the way of one lookup: a line of C, in the call where the query reached it. */
export interface Step {
  readonly title: string;
  readonly text: string;
  readonly functionName: string;
  readonly line: number;
  readonly before: number;
  readonly after: number;
}

/** The way of `SELECT * FROM orders WHERE id = 42`, one stop for each thing that has to happen. */
export const steps: ReadonlyArray<Step> = [
  {
    title: 'Read the letters',
    text: 'Postgres gets your query as plain text. A scanner cuts it into words, and this is where the characters “42” become the number 42. Remember the comment about the decimal point. It comes back later.',
    functionName: 'process_integer_literal',
    line: 11675,
    before: 9,
    after: 2,
  },
  {
    title: 'Find out what “orders” is',
    text: 'To Postgres a table’s name is a string to look up. It searches its own catalog tables and gets back a number, the one it files this table under.',
    functionName: 'relation_openrv_extended',
    line: 186,
    before: 3,
    after: 7,
  },
  {
    title: 'Guess how many rows will match',
    text: 'Planning runs on guesses. The primary key says ids are unique, so the guess here is easy: one row in 100,000.',
    functionName: 'var_eq_const',
    line: 405,
    before: 2,
    after: 1,
  },
  {
    title: 'Put a price on using the index',
    text: 'Every way to get the rows gets a price in made-up units, where reading one page in order costs 1. Going through the index comes to 8.31.',
    functionName: 'cost_index',
    line: 819,
    before: 5,
    after: 1,
  },
  {
    title: 'Keep the cheaper plan',
    text: 'Reading the whole table was priced first, at 2,073. The index plan arrives and is compared with it. The comparison allows 1% of slack, which matters more than you would think.',
    functionName: 'compare_path_costs_fuzzily',
    line: 211,
    before: 12,
    after: 12,
  },
  {
    title: 'Search inside the index',
    text: 'The index is a tree of sorted pages. On each page Postgres halves the range until one entry is left. These are the real bounds from this run.',
    functionName: '_bt_binsrch',
    line: 394,
    before: 2,
    after: 10,
  },
  {
    title: 'Check that you may see the row',
    text: 'The index points at a place in the table. Before handing the row over, Postgres asks whether it exists for you, because another transaction could have deleted it or not have finished adding it.',
    functionName: 'HeapTupleSatisfiesMVCC',
    line: 1028,
    before: 10,
    after: 1,
  },
  {
    title: 'Send it back',
    text: 'Five columns are turned into text again and put in a message to your program. Then the server goes back to waiting.',
    functionName: 'printtup',
    line: 334,
    before: 5,
    after: 8,
  },
];

export interface Stop {
  readonly frame: number;
  readonly functionIndex: number;
}

/** Finds the call that a step talks about. */
export const locate = (atlas: Atlas.Atlas, run: Run, step: Step): Stop | undefined => {
  const frame = Look.framesOf(atlas, run.trace, step.functionName)[0];

  return frame === undefined
    ? undefined
    : { frame, functionIndex: run.trace.frames.functionIndex[frame] ?? 0 };
};
