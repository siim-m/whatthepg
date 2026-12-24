import type * as Atlas from '@wyq/trace/Atlas';
import * as Plan from '@wyq/trace/Plan';
import * as Probe from '@wyq/trace/Probe';
import * as Trace from '@wyq/trace/Trace';
import * as Wire from '@wyq/trace/Wire';

/** A query that ran, with everything the recorder saw. */
export interface Run {
  readonly sql: string;
  readonly milliseconds: number;
  /** Whether it ran in this browser or when the site was built. */
  readonly isLive: boolean;
  readonly reply: Wire.Reply;
  readonly plans: ReadonlyArray<Plan.PlanNode>;
  readonly trace: Trace.Trace;
  readonly totals: Trace.Totals;
  readonly boot: number;
  /** What the server sent, before any of it was read. */
  readonly parts: Parts;
}

export interface Parts {
  readonly sql: string;
  readonly milliseconds: number;
  readonly isLive: boolean;
  readonly plans: ReadonlyArray<string>;
  readonly reply: Uint8Array;
  readonly words: Uint32Array;
  readonly counts: Uint32Array;
  readonly boot: number;
}

export const make = (atlas: Atlas.Atlas, parts: Parts): Run => {
  const trace = Trace.decode(atlas, parts.words, parts.counts);

  return {
    parts,
    sql: parts.sql,
    milliseconds: parts.milliseconds,
    isLive: parts.isLive,
    boot: parts.boot,
    reply: Wire.read(parts.reply),
    plans: parts.plans.map(Plan.parse),
    trace,
    totals: Trace.totals(atlas, trace),
  };
};

/** Every path the planner weighed during the run. */
export const paths = (atlas: Atlas.Atlas, run: Run): ReadonlyArray<Probe.PathOffer> =>
  Probe.paths(
    run.trace,
    atlas.index.enums['NodeTag'] ?? {},
    atlas.index.enums['UpperRelationKind'] ?? {}
  );

/** The rows of the run's last statement. */
export const rows = (run: Run): ReadonlyArray<ReadonlyArray<string | null>> =>
  run.reply.results.at(-1)?.rows ?? [];

/** Pages that the plan's nodes asked for, whether from memory or disk. */
export const pages = (run: Run): number =>
  run.plans.reduce(
    (total, plan) => total + (plan['Shared Hit Blocks'] ?? 0) + (plan['Shared Read Blocks'] ?? 0),
    0
  );
