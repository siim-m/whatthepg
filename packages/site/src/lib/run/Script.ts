import type { Lab } from '#lib/data/Lab.svelte.ts';
import type { Statement } from '#lib/engine/EngineRpc.ts';
import type * as Run from './Run.ts';
import type { Session } from './Session.ts';

export interface Outcome {
  /** The last statement, recorded, or the one before it that failed. */
  readonly run: Run.Run;
  /** Which statement failed before the last one was reached, from 0. */
  readonly stoppedAt: number | undefined;
}

/** A script with nothing in it but comments and semicolons. */
export class NothingToRun extends Error {
  constructor(message = 'There is nothing to run.') {
    super(message);
  }
}

const scriptWarmUps = 2;

/** Whether running it a few times first changes nothing but the caches. */
export const canWarmUp = ({ sql, isRepeatable }: Statement): boolean =>
  isRepeatable && !/\bpg_sleep/iu.test(sql);

/** Runs a script in one session and records its last statement, warmed up if the caller allows it. */
export const perform = async (
  lab: Lab,
  session: Session,
  statements: ReadonlyArray<Statement>,
  isWarm: boolean
): Promise<Outcome | undefined> => {
  const last = statements.at(-1);

  if (last === undefined) return undefined;

  for (const [index, { sql }] of statements.slice(0, -1).entries()) {
    const run = await lab.run(session, sql, { isRecorded: false });

    if (run.reply.error !== undefined) return { run, stoppedAt: index };
  }

  const warmUps = isWarm && canWarmUp(last) ? scriptWarmUps : 0;

  return { run: await lab.run(session, last.sql, { warmUps }), stoppedAt: undefined };
};
