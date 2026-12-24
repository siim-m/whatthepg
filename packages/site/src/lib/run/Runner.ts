import type { Run } from './Run.ts';
import type { Session } from './Session.ts';

export interface RunOptions {
  /** Whether to keep a trace, which slows heavy queries down. Rows are counted either way. */
  readonly isRecorded: boolean;
}

/** Runs SQL on real servers: in the visitor's browser, or under Node.js when the site is built. */
export interface Runner {
  readonly run: (session: Session, sql: string, options?: RunOptions) => Promise<Run>;
}

const warmUps = 5;

/** Runs a query a few times first, so that what gets recorded is its usual path with warm caches. */
export const runWarm = async (runner: Runner, session: Session, sql: string): Promise<Run> => {
  for (let time = 0; time < warmUps; time += 1) {
    await runner.run(session, sql, { isRecorded: false });
  }

  return runner.run(session, sql);
};
