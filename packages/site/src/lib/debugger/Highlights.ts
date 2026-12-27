import * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { count } from '#lib/figures/Format.ts';
import * as Call from '#lib/journey/Call.ts';
import * as Look from '#lib/run/Look.ts';
import type { Run } from '#lib/run/Run.ts';

export interface Highlight {
  readonly label: string;
  readonly title: string;
  readonly text: string;
  readonly detail: string;
  readonly call: Call.Call;
  readonly line: number;
  readonly event: number;
  readonly value: string;
}

export const chapters = [
  'The query',
  'Read the SQL',
  'Identify 42',
  'Compare types',
  'Check the index',
  'Find the row',
  'Send the result',
];

/** Resolve each close-up against the current recording. Never borrow an event from the other SQL. */
export const highlightsOf = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas.Atlas,
  run: Run
): Promise<readonly Highlight[]> => {
  const { trace } = run;
  const scan = Look.scans(run)[0];
  const decimal = scan?.Filter?.includes('::numeric') === true;

  const calledInside = (frame: number, ancestor: string) => {
    for (
      let parent = trace.frames.parent[frame] ?? -1;
      parent >= 0;
      parent = trace.frames.parent[parent] ?? -1
    ) {
      if (Atlas.nameOf(atlas, trace.frames.functionIndex[parent] ?? 0) === ancestor) return true;
    }

    return false;
  };

  const calls = async (
    name: string,
    { all = false, inside }: { readonly all?: boolean; readonly inside?: string } = {}
  ) => {
    // WARNING: the first index search in a new session can be in Postgres' own catalog.
    const frames = Look.framesOf(atlas, trace, name).filter(
      (frame) => inside === undefined || calledInside(frame, inside)
    );

    const index = trace.frames.functionIndex[frames[0] ?? -1];

    if (index === undefined) throw new Error(`The recording has no call to ${name}.`);
    const source = await lab.functionSource(index);

    return (all ? frames : frames.slice(0, 1)).map((frame) =>
      Call.read(atlas, trace, source, frame)
    );
  };

  const [[parser], [literal], [types], indexes, [lookup], [reply]] = await Promise.all([
    calls('raw_parser'),
    calls('make_const'),
    calls('make_fn_arguments'),
    calls('match_index_to_operand', { all: true, inside: 'match_opclause_to_indexcol' }),
    decimal
      ? calls('numeric_eq', { inside: 'ExecSeqScanWithQual' })
      : calls('_bt_binsrch', { inside: 'IndexNext' }),
    calls('printtup'),
  ]);

  // SYNC: orders.id is the first column in seed.sql. The planner tests the left operand first.
  const index = indexes.find((call) =>
    call.notes.some(
      (note) => note.subject === 'indkey' && Explain.valueAt(atlas, trace, note.event)?.value === 1
    )
  );

  if (!parser || !literal || !types || !index || !lookup || !reply)
    throw new Error('Part of this lookup was not recorded.');

  const moment = (
    chapter: number,
    call: Call.Call,
    line: number,
    title: string,
    text: string,
    detail: string,
    value?: string
  ): Highlight => {
    const note = call.notes.find((n) => n.line === line);
    const event = note?.event ?? call.steps.find((step) => step.line === line)?.event;

    if (event === undefined) throw new Error(`The recording has no step at line ${line}.`);

    return {
      call,
      line,
      event,
      title,
      text,
      detail,
      label: chapters[chapter] ?? '',
      value: value ?? note?.text ?? '',
    };
  };

  const highlights = [
    moment(
      1,
      parser,
      77,
      'Is the grammar right?',
      'Your query arrives as text. Postgres checks how the pieces fit together. For example, is there a condition after WHERE?',
      'Zero means the grammar checks out. Postgres hasn’t checked whether the orders table exists yet.'
    ),
    moment(
      2,
      literal,
      decimal ? 424 : 375,
      decimal ? '42.0 is a decimal.' : '42 is an integer.',
      decimal
        ? 'Postgres sees the decimal point and picks a different type, even though the number is still forty-two.'
        : 'With no decimal point and a value this small, Postgres reads 42 as an integer, a type for whole numbers.',
      decimal
        ? '1700 is the number Postgres uses to identify its decimal type, called numeric.'
        : 'Postgres uses 23 as a label for the integer type. The value in your query is still 42.'
    ),
    moment(
      3,
      types,
      2023,
      decimal ? 'Two different types.' : 'Two integers.',
      decimal
        ? 'The ID is an integer. To compare it with 42.0, Postgres picks a version of “equals” that takes two decimals.'
        : 'To compare two integers, Postgres first checks the ID column. Does its type differ from the one the comparison needs?',
      decimal
        ? 'Is 23 different from 1700? Yes. Postgres will convert each ID to a decimal for this comparison.'
        : 'The != sign means “different from”. Both types are 23, so the answer is no. Postgres can use the ID as it is.'
    ),
    moment(
      4,
      index,
      Call.momentAt(index, index.end).line,
      decimal ? 'The shortcut is gone.' : 'There’s a shortcut.',
      decimal
        ? 'The shop has an index, a sorted list of IDs. It lists the original IDs. This query now asks about converted IDs.'
        : 'The shop has an index, a sorted list of IDs that point to orders. Can Postgres look up the ID in that list?',
      decimal
        ? 'The index doesn’t match the conversion. Postgres chooses to read the whole table.'
        : 'Yes. The column matches. That makes the index an option, and Postgres picks it.',
      index.returned
    ),
    decimal
      ? moment(
          5,
          lookup,
          lookup.source.detail.line,
          'Check every order.',
          'Postgres converts each ID to a decimal and checks whether it equals 42.0. It keeps looking after the first match.',
          'This is the function that compares two decimals. The counter includes repeated calls the replay skips.',
          count(Look.callsOf(atlas, trace, 'numeric_eq')) + ' calls to numeric_eq'
        )
      : moment(
          5,
          lookup,
          394,
          'Start in the middle.',
          'Postgres checks the middle entry on the first page of the index. That tells it which half to search next.',
          'This is a position on the index page. Postgres will follow the index to the order and read one table row.'
        ),
    moment(
      6,
      reply,
      311,
      'Here’s your order.',
      'The star in SELECT * asks for every column. Postgres counts how many values to put in its reply.',
      'Five values, one row. Try the other spelling of 42 and watch the number of rows checked.'
    ),
  ];

  if (highlights.some((step, i) => step.event <= (highlights[i - 1]?.event ?? -1)))
    throw new Error('The recording has no ordered path through these stops.');

  return highlights;
};

export interface Marker {
  readonly event: number;
  readonly label: string;
  readonly description: string;
}

const landmarks = [
  [
    'pg_parse_query',
    'Read the SQL',
    'Postgres breaks the text into pieces and checks how they fit together.',
  ],
  [
    'pg_analyze_and_rewrite_fixedparams',
    'Check names and types',
    'This is where Postgres starts working out what the names and values in the query mean.',
  ],
  [
    'parserOpenTable',
    'Look up a table',
    'Postgres looks up a table by name to find out what columns it has.',
  ],
  ['make_const', 'Read a value', 'Postgres works out how to store a value written into the SQL.'],
  [
    'make_fn_arguments',
    'Check the types',
    'Postgres checks whether a value needs a conversion before it can use it.',
  ],
  [
    'pg_plan_queries',
    'Choose a plan',
    'Postgres starts looking for a way to run the query. Costs here are estimates of work, in units of its own.',
  ],
  [
    'cost_seqscan',
    'Estimate a full scan',
    'How much work would it take to go through the table? Postgres works out an estimate here.',
  ],
  [
    'cost_index',
    'Estimate an index lookup',
    'Postgres estimates the work of using a sorted lookup structure called an index. It may still choose another way.',
  ],
  [
    'compare_path_costs_fuzzily',
    'Compare two options',
    'Postgres weighs two possible ways to get rows. It allows a small margin when it compares their costs.',
  ],
  ['ExecutorStart', 'Prepare to run', 'Postgres gets the pieces of the chosen plan ready.'],
  ['ExecInitSeqScan', 'Set up a table scan', 'This part of the plan reads a table in sequence.'],
  [
    'ExecInitIndexScan',
    'Set up an index scan',
    'This part of the plan uses an index to look up rows.',
  ],
  [
    '_bt_binsrch',
    'Search an index',
    'On a sorted index page, Postgres can rule out half the remaining entries at a time.',
  ],
  ['ExecSort', 'Sort rows', 'This part of the plan puts rows into order.'],
  [
    'printtup',
    'Send a row',
    'Postgres packs a row into a message for the program that asked for it.',
  ],
  [
    'ExecutorEnd',
    'Clean up',
    'Postgres is finished with this plan and can free the memory it used.',
  ],
] as const;

/** Only offer landmarks that this statement actually reached. */
export const markersOf = (atlas: Atlas.Atlas, run: Run): Marker[] => {
  const { frames } = run.trace;
  const first = new Map<string, number>();

  for (let frame = 0; frame < frames.count; frame += 1) {
    const name = Atlas.nameOf(atlas, frames.functionIndex[frame] ?? 0);

    if (!first.has(name) && !frames.isPartial[frame]) first.set(name, frames.start[frame] ?? 0);
  }

  return landmarks
    .flatMap(([name, label, description]) => {
      const event = first.get(name);

      return event === undefined ? [] : [{ event, label, description }];
    })
    .toSorted((a, b) => a.event - b.event);
};
