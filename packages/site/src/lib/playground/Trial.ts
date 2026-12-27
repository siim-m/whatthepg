import type * as Atlas from '@whatthepg/trace/Atlas';
import type { MapData } from '#lib/data/AtlasFiles.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import type { Statement } from '#lib/engine/EngineRpc.ts';
import type { Pair } from '#lib/run/Decide.ts';
import * as Look from '#lib/run/Look.ts';
import * as Script from '#lib/run/Script.ts';

export interface Queries {
  readonly a: string;
  readonly b: string;
}

/** A statement that failed before the one to record was reached. */
export interface Stop {
  /** Which it was, from 1. */
  readonly statement: number;
  readonly of: number;
}

/** What both scripts gave when they last ran, and what they were then. */
export interface Trial {
  readonly queries: Queries;
  readonly atlas: Atlas.Atlas;
  readonly map: MapData;
  readonly pair: Pair;
  readonly stops: readonly [a: Stop | undefined, b: Stop | undefined];
}

const { NothingToRun } = Script;

const sessions = {
  a: { name: 'playground-a', setup: [] },
  b: { name: 'playground-b', setup: [] },
};

type Statements = ReadonlyArray<Statement>;

const performBoth = async (
  lab: Lab,
  [a, b]: readonly [a: Statements, b: Statements],
  isWarm: boolean,
  isStale: () => boolean
): Promise<readonly [a: Script.Outcome, b: Script.Outcome] | undefined> => {
  const first = await Script.perform(lab, sessions.a, a, isWarm);

  if (first === undefined) throw new NothingToRun('A has nothing to run.');

  if (isStale()) return undefined;

  const second = await Script.perform(lab, sessions.b, b, isWarm);

  if (second === undefined) throw new NothingToRun('B has nothing to run.');

  return [first, second];
};

const startOver = async (lab: Lab): Promise<void> => {
  await lab.reset(sessions.a);
  await lab.reset(sessions.b);
};

/** Runs both scripts, each on a server that has just started; gives nothing if something newer waits. */
export const run = async (
  lab: Lab,
  queries: Queries,
  isStale: () => boolean
): Promise<Trial | undefined> => {
  const [atlas, map] = await Promise.all([lab.atlas(), lab.map()]);

  await startOver(lab);

  const a = await lab.split(sessions.a, queries.a);
  const b = await lab.split(sessions.b, queries.b);

  if (a.length === 0 && b.length === 0) throw new NothingToRun('There is nothing to run.');

  if (isStale()) return undefined;

  // WARNING: warm against cold would show forks that have nothing to do with the queries.
  const isWarm = [a, b].every((statements) => {
    const last = statements.at(-1);

    return last !== undefined && Script.canWarmUp(last);
  });

  let outcomes = await performBoth(lab, [a, b], isWarm, isStale);

  // SYNC: Servers.ts starts over without warming up when a SELECT turns out to write, which takes a transaction id.
  const hasWritten = ({ run: { trace } }: Script.Outcome): boolean =>
    Look.callsOf(atlas, trace, 'AssignTransactionId') > 0;

  if (isWarm && outcomes !== undefined && hasWritten(outcomes[0]) !== hasWritten(outcomes[1])) {
    await startOver(lab);
    outcomes = await performBoth(lab, [a, b], false, isStale);
  }

  if (outcomes === undefined) return undefined;

  const [first, second] = outcomes;

  const stopOf = ({ stoppedAt }: Script.Outcome, statements: Statements) =>
    stoppedAt === undefined ? undefined : { statement: stoppedAt + 1, of: statements.length };

  return {
    queries,
    atlas,
    map,
    pair: [first.run, second.run],
    stops: [stopOf(first, a), stopOf(second, b)],
  };
};
