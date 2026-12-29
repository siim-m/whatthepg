import * as Atlas from '@whatthepg/trace/Atlas';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { highlightsOf, markersOf } from '#lib/debugger/Highlights.ts';
import { count } from '#lib/figures/Format.ts';
import * as Call from '#lib/journey/Call.ts';
import { framesOf, scans } from '#lib/run/Look.ts';
import type { Run } from '#lib/run/Run.ts';
import { workOf, type Result } from './Execution.ts';
import { variantOf, type PresetKey } from './Experiments.ts';
import { decisionOf } from './LimitEvidence.ts';
import { planChecks } from './PlanChecks.ts';

export interface Stop {
  readonly event: number;
  readonly label: string;
  readonly title: string;
  readonly text: string;
  readonly detail?: string | undefined;
  readonly value?: string | undefined;
  readonly call?: Call.Call;
}

export interface Tour {
  readonly stops: readonly Stop[];
  readonly focus: number;
}

const focusOn = (stops: readonly Stop[], label: string): Tour => ({
  stops,
  focus: Math.max(
    0,
    stops.findIndex((s) => s.label === label)
  ),
});

export const general = (atlas: Atlas.Atlas, run: Run): Tour => {
  const stops = markersOf(atlas, run).map((m) => ({
    event: m.event,
    label: m.label,
    title: m.label,
    text: m.description,
  }));

  if (stops.length) return { stops, focus: 0 };
  const { frames } = run.trace;
  const name = Atlas.nameOf(atlas, frames.functionIndex[0] ?? 0);

  return {
    stops: [
      {
        event: frames.start[0] ?? 0,
        label: 'First call',
        title: name,
        text: 'The recording starts here. Open Functions to see the rest of the calls in this statement.',
      },
    ],
    focus: 0,
  };
};

type Copy = Pick<Stop, 'title' | 'text' | 'detail'>;

export const tourOf = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas.Atlas,
  result: Result,
  name: PresetKey
): Promise<Tour> => {
  const { run, side } = result;
  const fallback = general(atlas, run);
  const variant = variantOf(name, side, result.sql);

  if (!variant || run.reply.error) return fallback;

  if (variant.kind === 'lookup') {
    const { decimal, literal } = variant;
    const scan = scans(run)[0];

    const expected = decimal
      ? scan?.Filter?.includes('::numeric')
      : scan?.['Index Name'] === 'orders_pkey';

    if (!expected || workOf(run).returned !== 1) return fallback;
    const stops = await highlightsOf(lab, atlas, run);

    const refined = stops.map((stop) => {
      if (stop.label === 'Identify 42')
        return {
          ...stop,
          label: 'Read the number',
          title: literal + (decimal ? ' is a decimal.' : ' is an integer.'),
          text: decimal
            ? 'The decimal point makes Postgres give this number its decimal type, even though its value is a whole number.'
            : 'With no decimal point and a value this small, Postgres reads this as a whole number.',
          detail: decimal
            ? '1700 is the number Postgres uses to identify its decimal type, called numeric.'
            : 'Postgres labels the integer type with the number 23. The value in the query is still ' +
              literal +
              '.',
        };

      if (stop.label === 'Find the row' && !decimal)
        return {
          ...stop,
          title: 'Which half has the ID?',
          text: 'Postgres checks the middle entry on an index page. Each comparison rules out half the remaining entries.',
          detail: 'Step through the positions Postgres actually checked.',
        };

      if (stop.label === 'Find the row' && decimal)
        return {
          ...stop,
          text:
            'Postgres converts each ID to a decimal and checks whether it equals ' +
            literal +
            '. It keeps looking after the first match.',
        };

      if (stop.label === 'Send the result')
        return {
          ...stop,
          detail:
            'Five values, one row. The amount of work it took to find this order is in Compare.',
        };

      if (stop.label !== 'Compare types') return stop;

      if (!decimal)
        return {
          ...stop,
          title: 'Does the ID need a conversion?',
          text:
            'Postgres uses 23 as a label for an integer. It sees two integers here, the ID column and ' +
            literal +
            '.',
          detail:
            'The code asks whether the types differ. They match, so Postgres can look up the ID as written.',
        };

      return {
        ...stop,
        title: 'The ID needs a conversion.',
        text:
          'The ID is an integer (23). Writing ' +
          literal +
          ' made Postgres choose a comparison that expects a decimal (1700).',
        detail:
          'Each ID gets converted to a decimal. The index lists the original integers, so it can’t answer that comparison.',
      };
    });

    return focusOn(refined, 'Compare types');
  }

  const { trace } = run;
  const scan = scans(run)[0];
  const { checked } = workOf(run);
  const selected: Stop[] = [];

  const keep = (which: string, label?: string, copy?: Copy) => {
    const stop = fallback.stops.find((s) => s.label === which);

    if (stop) selected.push({ ...stop, ...copy, label: label ?? which });
  };

  const inspect = async (fn: string, at: number, line: number, label: string, copy: Copy) => {
    const frame = framesOf(atlas, trace, fn).at(at);

    if (frame === undefined || trace.frames.isPartial[frame]) return;
    const index = trace.frames.functionIndex[frame];

    if (index === undefined) return;
    const source = await lab.functionSource(index);
    const call = Call.read(atlas, trace, source, frame);
    const note = call.notes.find((n) => n.line === line);

    if (!note || note.event >= trace.completeUntil) return;
    selected.push({ event: note.event, label, call, value: note.text, ...copy });
  };

  const finish = (label: string) =>
    focusOn(
      selected.toSorted((a, b) => a.event - b.event),
      label
    );

  keep('Read the SQL');

  if (variant.kind === 'limit') {
    const viaId = scan?.['Index Name'] === 'orders_pkey';

    if (checked === undefined || (!viaId && scan?.['Index Name'] !== 'orders_placed_at_idx'))
      return fallback;
    keep('Choose a plan', 'Two ways to search', {
      title: 'By ID or by date?',
      text: 'The query filters by date but asks for the rows in ID order. The orders table has a sorted index on each of those columns.',
      detail:
        'Postgres could walk the IDs until it finds enough matches. Or it could get the recent orders by date and sort them by ID.',
    });
    const estimate = scan?.['Plan Rows'];
    const { limit } = variant;
    await inspect('adjust_limit_rows_costs', -1, 3891, 'Estimate an early stop', {
      title: 'How soon could it stop?',
      text:
        'Postgres expects to stop early in ID order. It only needs ' +
        limit +
        (limit === 1 ? ' match.' : ' matches.'),
      detail: estimate
        ? 'It estimates ' +
          count(estimate) +
          ' matches in 100,000 orders. Evenly spaced, that would mean reading about ' +
          count(Math.round((100000 * limit) / estimate)) +
          ' orders. In this table the newest dates are all at the end.'
        : undefined,
    });
    const decision = await decisionOf(lab, atlas, run);

    if (decision) {
      for (const { test, ...copy } of planChecks(decision)) {
        selected.push({
          event: test.event,
          call: test.call,
          value: test.call.notes.find((n) => n.event === test.event)?.text,
          ...copy,
        });
      }
    }

    keep('Set up an index scan', 'Read the orders', {
      title: viaId ? 'Recent orders have the highest IDs.' : 'Start with the recent orders.',
      text: viaId
        ? 'Each new order gets the next ID, so the first matching date is almost at the end of the ID index.'
        : 'The date index points straight to the matching orders. Postgres still has to put them in ID order.',
      detail:
        'The scan checked ' +
        count(checked) +
        ' orders to return ' +
        count(workOf(run).returned) +
        '. Change the dates or the data and the point where the plan changes can move.',
    });
    keep('Sort rows');
    keep('Send a row');

    return finish('Compare the costs');
  }

  if (variant.kind === 'pages') {
    const tieBreak = variant.stable;
    keep('Choose a plan', 'Read the page size', {
      title: side === 0 ? 'Keep the first ten.' : 'Keep twenty and skip ten.',
      text:
        side === 0
          ? 'LIMIT 10 asks for the first ten people in country order.'
          : 'OFFSET 10 means skip the first ten people. To return the next ten, Postgres needs to work out who the first twenty are.',
      detail: tieBreak
        ? 'The ID now gives people in the same country a fixed order.'
        : 'Where do two people from the same country belong? The query leaves that open.',
    });
    keep('Set up a table scan', 'Read the users');
    keep('Sort rows', 'Order by country', {
      title: tieBreak ? 'Each person has a place.' : 'Many people tie.',
      text: tieBreak
        ? 'Postgres compares countries first. If two people live in the same country, the smaller ID goes first.'
        : 'If two people live in the same country, this query gives Postgres no reason to put either person first. Both orders are valid.',
    });
    await inspect('tuplesort_puttuple_common', 20, 1139, 'Check the 21st row', {
      title: side === 0 ? 'Time to discard some rows.' : 'Keep collecting rows.',
      text:
        side === 0
          ? 'Postgres only needs ten people. At row 21 it has more than twice that many, so it switches to keeping just the best ten.'
          : 'Postgres needs twenty people for this page. At row 21 it’s still below twice that many, so it keeps collecting.',
      detail: tieBreak
        ? 'Breaking ties by ID gives the same order however many rows Postgres keeps.'
        : 'Changing when rows get discarded can change who survives a tie. Someone on page one can reappear on page two.',
    });
    keep('Send a row');

    return finish('Check the 21st row');
  }

  if (variant.kind === 'sixth') {
    const status = scan?.['Index Name'] === 'orders_status_idx';

    if (checked === undefined || (!status && scan?.['Index Name'] !== 'orders_placed_at_idx'))
      return fallback;
    keep('Read a value', 'Fill in the status', {
      title: 'One query, many possible values.',
      text: 'PREPARE gives a query a name. Each EXECUTE supplies the value for $1. Here the app keeps asking for the ten most recent cancelled orders.',
      detail:
        'This recording follows the last EXECUTE. The earlier ones set up the history that Postgres uses here.',
    });
    await inspect('choose_custom_plan', 0, 1212, 'Count previous runs', {
      title: side === 0 ? 'Plan for “cancelled” again.' : 'Consider a reusable plan.',
      text: 'Postgres counts how many plans it has made for specific values. The test asks whether that number is still below five.',
      detail:
        side === 0
          ? 'Four so far. On this run Postgres makes a fifth plan that knows the exact status we want.'
          : 'Five already. Postgres can now compare the earlier plans with one that works for any status. Either could win.',
    });
    await inspect('choose_custom_plan', 1, 1227, 'Compare the plans', {
      title: 'Planning once looks cheaper.',
      text: 'The reusable plan is on the left. On the right is the average cost of the earlier plans, including the work of planning them.',
      detail:
        'The reusable plan wins here. Without the exact status, it expects to find ten matches fairly quickly among the newest orders.',
    });
    keep('Set up an index scan', 'Look for cancellations', {
      title: status ? 'Look up the status directly.' : 'Read newest orders first.',
      text: status
        ? 'The status index immediately shows that the table has no cancelled orders.'
        : 'This table has no cancelled orders. Postgres works backwards from the newest order, checking every one before it can stop.',
      detail:
        'The scan checked ' + count(checked) + ' orders. You can see the chosen index under Plan.',
    });
    keep('Clean up');

    return finish('Count previous runs');
  }

  if (variant.kind === 'already') {
    const { withCountry } = variant;
    const planType = run.plans[0]?.['Node Type'];

    keep('Choose a plan', 'Plan the self-join', {
      title: withCountry ? 'Filter by city and country.' : 'Filter by city only.',
      text: withCountry
        ? "The query adds AND a.country = 'Iceland'. Every user in Reykjavik is in Iceland, so the matching rows do not change."
        : 'Postgres looks for users in Reykjavik who share a name. It estimates 119 matching users.',
    });

    if (withCountry) {
      await inspect('clauselist_selectivity_ext', 0, 255, 'Multiply the two chances', {
        title: 'Postgres multiplies the two filters.',
        text: 'Postgres tracks city and country separately. It assumes they are independent and multiplies 1.19% by 1.19%, shrinking the estimate to 0.014% — about 1 person.',
        detail:
          'Without CREATE STATISTICS, Postgres does not know that living in Reykjavik already implies Iceland.',
      });
    } else {
      await inspect('clauselist_selectivity_ext', 0, 135, 'Check the filter count', {
        title: 'Only one filter to estimate.',
        text: 'With a single WHERE clause on city, Postgres uses the city statistics directly and expects 119 people in Reykjavik.',
      });
    }

    await inspect('initial_cost_nestloop', 0, 3432, 'Expect 119 rows or 1?', {
      title: withCountry
        ? 'Postgres thinks only 1 row matches.'
        : 'Too many rows for a nested loop.',
      text: withCountry
        ? 'Because outer_path_rows rounded down to 1, Postgres skips charging for repeated inner scans and picks a Nested Loop.'
        : 'Expecting 119 people, Postgres sees that repeating an index lookup 119 times is expensive, so it picks a Merge Join.',
      detail: withCountry
        ? 'At runtime, 119 people actually show up. Postgres scans the inner table 119 times — reading 673,147 rows.'
        : 'A Merge Join reads both sides once (20,000 rows total) and finishes in ~29 ms.',
    });

    keep('Set up a table scan', 'Scan the users', {
      title:
        planType === 'Nested Loop' ? 'Nested Loop repeats 119 times.' : 'Merge Join scans once.',
      text:
        planType === 'Nested Loop'
          ? 'The outer scan finds 119 users in Reykjavik. For each one, the inner loop rescans for matching names.'
          : 'Both copies of users are filtered once, sorted by name, and merged in a single pass.',
      detail:
        checked !== undefined
          ? 'Checked ' + count(checked) + ' rows across ' + count(workOf(run).scans) + ' scans.'
          : undefined,
    });
    keep('Send a row');

    return finish('Expect 119 rows or 1?');
  }

  return fallback;
};

/** Resolve a `functionName:line` target to the matching curated Highlight stop before falling back. */
export const resolveTarget = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas.Atlas,
  result: Result,
  scenario: PresetKey,
  target: string
): Promise<number | undefined> => {
  const [fn, rawLine] = target.split(':');
  const line = Number(rawLine);

  if (!fn || !Number.isInteger(line) || line <= 0) return undefined;
  const tour = await tourOf(lab, atlas, result, scenario).catch(() => general(atlas, result.run));

  const match = tour.stops.find((stop) => {
    if (stop.call) {
      return (
        stop.call.source.detail.name === fn && Call.momentAt(stop.call, stop.event).line === line
      );
    }

    const frame = result.run.trace.frameOf[stop.event] ?? 0;
    const id = result.run.trace.frames.functionIndex[frame] ?? 0;

    return Atlas.nameOf(atlas, id) === fn;
  });

  if (match) return match.event;

  return eventAt(lab, atlas, result.run, target);
};

/** Locate a recorded event for a `functionName:line` deep link (e.g. `choose_custom_plan:1212`). */
export const eventAt = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas.Atlas,
  run: Run,
  target: string
): Promise<number | undefined> => {
  const [fn, rawLine] = target.split(':');
  const line = Number(rawLine);

  if (!fn || !Number.isInteger(line) || line <= 0) return undefined;
  const { trace } = run;
  const frames = framesOf(atlas, trace, fn);

  if (!frames.length) return undefined;

  const second = frames[1];

  // WARNING: on run 6, call 0 tests the -1 sentinel at line 1227; call 1 compares real costs.
  const ordered =
    fn === 'choose_custom_plan' && line === 1227 && second !== undefined
      ? [second, ...frames]
      : frames;

  for (const frame of ordered) {
    if (trace.frames.isPartial[frame]) continue;
    const index = trace.frames.functionIndex[frame];

    if (index === undefined) continue;
    const source = await lab.functionSource(index);
    const call = Call.read(atlas, trace, source, frame);
    const note = call.notes.findLast((n) => n.line === line && n.event < trace.completeUntil);

    if (note) return note.event;
    const step = call.steps.find((s) => s.line === line && s.event < trace.completeUntil);

    if (step) return step.event;
  }

  return undefined;
};
