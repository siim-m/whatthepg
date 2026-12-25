import type { Run } from './Run.ts';
import type { Session } from './Session.ts';

export interface RunOptions {
  /** Whether to keep a trace, which slows heavy queries down. Rows are counted either way. */
  readonly isRecorded?: boolean;
  /** How often to run the query first, so that what gets recorded is its usual path with warm caches. */
  readonly warmUps?: number;
}

/** Runs SQL on real servers: in the visitor's browser, or under Node.js when the site is built. */
export interface Runner {
  readonly run: (session: Session, sql: string, options?: RunOptions) => Promise<Run>;
}

/** How often the article's own queries run before they are recorded. */
export const usualWarmUps = 5;

export const runWarm = (runner: Runner, session: Session, sql: string): Promise<Run> =>
  runner.run(session, sql, { warmUps: usualWarmUps });

/** The middle one of several timings, which one slow run doesn't move. */
export const middle = (times: ReadonlyArray<number>): number =>
  times.toSorted((one, other) => one - other)[Math.floor(times.length / 2)] ?? 0;
