import type { Atlas } from '@wyq/trace/Atlas';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { repeatedIds, workOf, type Result } from '#lib/debugger/Execution.ts';
import { experiments, pageSql, type Pair, type Side } from '#lib/debugger/Experiments.ts';
import { tourOf } from '#lib/debugger/Tour.ts';
import { scans } from '#lib/run/Look.ts';
import { rows } from '#lib/run/Run.ts';

export const lookup = experiments[0];
export const pagination = experiments[2];

export const lookupSQL = (id: number): Pair<string> => [
  lookup.sql[0].replace('42;', id + ';'),
  lookup.sql[1].replace('42.0;', id + '.0;'),
];

export const sortedPages: Pair<string> = [pageSql(0, true), pageSql(1, true)];

export const lookupFacts = (pair: Pair<Result>) => {
  const [whole, decimal] = pair;
  const first = rows(whole.run)[0];
  const second = rows(decimal.run)[0];
  const id = first?.[0];

  const same =
    !!first &&
    !!second &&
    first.length === second.length &&
    first.every((v, i) => v === second[i]) &&
    rows(whole.run).length === 1 &&
    rows(decimal.run).length === 1;

  const left = workOf(whole.run);
  const right = workOf(decimal.run);
  const filter = scans(decimal.run)[0]?.Filter;

  const converted =
    same &&
    !!filter?.includes('::numeric') &&
    left.method === 'ID index' &&
    left.checked === 1 &&
    right.method === 'Table scan';

  return { id, same, first, converted, filter, left, right };
};

export const pageFacts = (pair: Pair<Result>) => {
  const [a, b] = pair;
  const lists = [rows(a.run), rows(b.run)] as const;
  const repeated = repeatedIds(a, b);
  const countries = new Set(lists.flat().map((row) => row[2]));
  const total = lists[0].length + lists[1].length;

  return {
    lists,
    repeated,
    total,
    unique: total - repeated.size,
    country: countries.size === 1 ? lists[0][0]?.[2] : undefined,
  };
};

/** Only offer the specific C comparison when the chosen run really contains it. */
export const detailOf = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas,
  result: Result,
  name: 'lookup' | 'pages',
  side: Side
) => {
  const tour = await tourOf(lab, atlas, result, name);
  const stop = tour.stops[tour.focus];

  if (!stop?.call || !stop.value) return undefined;
  const { call, event } = stop;
  const { trace } = result.run;

  if (
    event >= trace.completeUntil ||
    trace.gaps.has(call.frame) ||
    trace.frames.isPartial[call.frame]
  )
    return undefined;

  const expected =
    name === 'lookup'
      ? {
          name: 'make_fn_arguments',
          line: 2023,
          value: side === 1 ? '23 != 1700 is true' : '23 != 23 is false',
        }
      : {
          name: 'tuplesort_puttuple_common',
          line: 1139,
          value: side === 1 ? '21 > 40 is false' : '21 > 20 is true',
        };

  const note = call.notes.find((n) => n.event === event);
  const code = call.source.lines[expected.line - 1]?.trim();

  if (
    call.source.detail.name !== expected.name ||
    note?.line !== expected.line ||
    note.text !== expected.value ||
    !code
  )
    return undefined;

  return {
    code,
    event,
    line: note.line,
    value: note.text,
    file: call.source.path.split('/').at(-1),
    functionName: call.source.detail.name,
  };
};

export type Detail = NonNullable<Awaited<ReturnType<typeof detailOf>>>;
