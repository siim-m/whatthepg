import * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import { fuzz } from '#lib/chapters/LimitCliff.ts';
import { formatNumber } from '#lib/code/Values.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import * as Call from '#lib/journey/Call.ts';
import { framesOf, scans } from '#lib/run/Look.ts';
import { paths, type Run } from '#lib/run/Run.ts';

export interface CostTest {
  readonly line: number;
  readonly event: number;
  readonly expression: string;
  readonly left: string;
  readonly right: string;
  readonly operator: '>' | '<';
  readonly passed: boolean;
  readonly call: Call.Call;
}

export interface Decision {
  readonly id: number;
  readonly date: number;
  readonly margin: CostTest;
  readonly reverse: CostTest | undefined;
  readonly startup: CostTest | undefined;
  readonly final: CostTest | undefined;
  readonly removed: boolean;
}

const observed = (
  atlas: Atlas.Atlas,
  run: Run,
  call: Call.Call,
  line: number,
  operator: '>' | '<',
  left: number,
  right: number
): CostTest | undefined => {
  const note = call.notes.find((n) => n.line === line && n.subject.startsWith('comparison '));
  const expression = call.source.lines[line - 1]?.trim();

  if (!note || !expression || note.event >= run.trace.completeUntil) return undefined;
  const one = Explain.valueAt(atlas, run.trace, note.event, 0);
  const two = Explain.valueAt(atlas, run.trace, note.event, 1);

  if (one?._tag !== 'Double' || two?._tag !== 'Double' || one.value !== left || two.value !== right)
    return undefined;

  return {
    line,
    event: note.event,
    expression,
    left: formatNumber(left),
    right: formatNumber(right),
    operator,
    passed: operator === '>' ? one.value > two.value : one.value < two.value,
    call,
  };
};

/** Match the last two LIMIT paths to the actual operands, in both comparison orders. */
export const decisionOf = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas.Atlas,
  run: Run
): Promise<Decision | undefined> => {
  const { trace } = run;
  const { frames } = trace;

  const candidates = paths(atlas, run).filter(
    (p) => p.target === 'UPPERREL_FINAL' && p.tag === 'T_LimitPath'
  );

  const [id, date] = candidates.toSorted((one, two) => one.startup - two.startup);

  if (candidates.length !== 2 || !id || !date || id.rel !== date.rel || id.startup >= date.startup)
    return undefined;
  const index = scans(run)[0]?.['Index Name'];

  if (index !== 'orders_pkey' && index !== 'orders_placed_at_idx') return undefined;

  if (
    (index === 'orders_pkey') !== id.isCheapest ||
    (index === 'orders_placed_at_idx') !== date.isCheapest
  )
    return undefined;

  const read = async (frame: number, parentName: string) => {
    const parent = frames.parent[frame] ?? -1;
    const fn = frames.functionIndex[frame];

    if (fn === undefined || parent < 0 || frames.isPartial[frame] || trace.gaps.has(frame))
      return undefined;

    if (Atlas.nameOf(atlas, frames.functionIndex[parent] ?? 0) !== parentName) return undefined;
    const source = await lab.functionSource(fn);

    return Call.read(atlas, trace, source, frame);
  };

  const lastOffer = Math.max(id.at, date.at);

  const frame = framesOf(atlas, trace, 'compare_path_costs_fuzzily').find(
    (f) => (frames.start[f] ?? 0) > lastOffer
  );

  if (frame === undefined) return undefined;
  const call = await read(frame, 'add_path');

  if (!call) return undefined;
  const margin = observed(atlas, run, call, 199, '>', id.total, date.total * fuzz);

  if (!margin) return undefined;
  const removed = date.replacedBy !== undefined || date.rejected;

  const reverse = observed(atlas, run, call, 211, '>', date.total, id.total * fuzz);

  const startup = margin.passed
    ? observed(atlas, run, call, 203, '>', date.startup, id.startup * fuzz)
    : observed(atlas, run, call, 215, '>', id.startup, date.startup * fuzz);

  const decision = { id: id.total, date: date.total, margin, reverse, startup, removed };

  if (removed) return { ...decision, final: undefined };

  for (const later of framesOf(atlas, trace, 'compare_path_costs')) {
    if ((frames.start[later] ?? 0) <= call.end) continue;
    const cost = await read(later, 'set_cheapest');

    if (!cost) continue;
    const final = observed(atlas, run, cost, 97, '<', date.total, id.total);

    if (final) return { ...decision, final };
  }

  return { ...decision, final: undefined };
};
