import type { Atlas } from '@whatthepg/trace/Atlas';
import type { Facts } from '#lib/chapters/LimitCliff.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { snapshot, workOf, type Result } from '#lib/debugger/Execution.ts';
import {
  experiments,
  savedRun,
  type Experiment as Scenario,
  type Pair,
  type Side,
  variantOf,
} from '#lib/debugger/Experiments.ts';
import { decisionOf, type CostTest, type Decision } from '#lib/debugger/LimitEvidence.ts';
import { scans } from '#lib/run/Look.ts';
import { rows } from '#lib/run/Run.ts';

export const example = experiments[1];

export interface Sample {
  readonly orders: number;
  readonly matches: number;
  readonly firstMatch: number;
  readonly benchmark?: Pair<number>;
}

export const sampleOf = ({ firstMatch, matches, orders, points }: Facts): Sample => {
  const shop = { firstMatch, matches, orders };
  const first = points.find((p) => p.limit === 33);
  const second = points.find((p) => p.limit === 34);

  if (
    !first ||
    !second ||
    first.rowsRead !== firstMatch - 1 + first.limit ||
    second.rowsRead !== matches
  )
    return shop;

  return { ...shop, benchmark: [first.milliseconds, second.milliseconds] };
};

export const liveLimit = (n: number) => example.sql[0].replace(/33;$/u, String(n) + ';');

export const newestFirst = liveLimit(33).replace('ORDER BY id', 'ORDER BY id DESC');

export const queryLimit = (sql: string) => {
  const variant = variantOf('limit', 0, sql);

  return variant?.kind === 'limit' ? variant.limit : undefined;
};

export const loadSaved = async (
  lab: Pick<Lab, 'recording'>,
  scenario: Scenario = example
): Promise<Pair<Result>> => {
  const runs = await lab.recording(scenario.key);
  const get = (side: Side) => snapshot(savedRun(scenario, side, runs), scenario.sql[side], side);

  return [get(0), get(1)];
};

const tenths = (time: number) => Math.round(time * 10);
export const ms = (time: number) => (time < 0.1 ? '<0.1 ms' : tenths(time) / 10 + ' ms');

export const timeDifference = (a: number, b: number) => {
  const difference = tenths(a) - tenths(b);

  if (!difference || Math.max(a, b) < 0.1) return undefined;

  return { faster: difference > 0 ? 1 : 0, delta: Math.abs(difference) / 10 } as const;
};

export const analyze = (pair: Pair<Result>, sample: Sample) => {
  const [a, b] = pair;
  const left = workOf(a.run);
  const right = workOf(b.run);
  const first = Number(rows(a.run)[0]?.[0]);
  const estimate = scans(a.run)[0]?.['Plan Rows'];
  const expected = estimate ? Math.round((sample.orders * left.returned) / estimate) : undefined;

  const classic =
    left.method === 'ID index' &&
    right.method === 'Date index' &&
    left.checked === sample.firstMatch - 1 + 33 &&
    right.checked === sample.matches &&
    first === sample.firstMatch &&
    Number(rows(b.run)[0]?.[0]) === first &&
    left.returned === 33 &&
    right.returned === 34;

  const timed = a.run.isLive && b.run.isLive && a.timing?.samples === 3 && b.timing?.samples === 3;
  const saved = !a.run.isLive && !b.run.isLive;

  const times =
    timed && a.timing && b.timing
      ? ([a.timing.ms, b.timing.ms] as const)
      : saved && classic
        ? sample.benchmark
        : undefined;

  const difference = times ? timeDifference(...times) : undefined;

  return {
    left,
    right,
    first,
    estimate,
    expected,
    classic,
    times,
    saved,
    difference,
    gap:
      left.checked !== undefined && right.checked !== undefined
        ? left.checked - right.checked
        : undefined,
  };
};

export type Analysis = ReturnType<typeof analyze>;

export interface Evidence {
  readonly costs: Pair<Decision>;
  readonly reverse: CostTest;
  readonly final: CostTest;
}

export const choiceOf = (cost: Decision | undefined) => {
  if (!cost?.startup) return undefined;

  if (cost.removed && !cost.margin.passed && cost.reverse?.passed && !cost.startup.passed)
    return cost.reverse;

  if (!cost.removed && cost.margin.passed && cost.startup.passed && cost.final?.passed)
    return cost.final;

  return undefined;
};

export const evidenceOf = async (
  lab: Pick<Lab, 'functionSource'>,
  atlas: Atlas,
  pair: Pair<Result>
): Promise<Evidence | undefined> => {
  const [a, b] = await Promise.all(pair.map((result) => decisionOf(lab, atlas, result.run)));

  const reverse = choiceOf(a);
  const final = choiceOf(b);

  if (
    !a ||
    !b ||
    reverse?.operator !== '>' ||
    final?.operator !== '<' ||
    a.margin.expression !== b.margin.expression
  )
    return undefined;

  return { costs: [a, b], reverse, final };
};
