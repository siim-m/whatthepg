import type { Run } from './Run.ts';

const almostTimeout = 19_000;

const isTimeout = (run: Run): boolean => run.milliseconds > almostTimeout;

/** SYNC: Postgres' errcodes.txt lists these codes, and Postgres.ts sets `statement_timeout` to 20 seconds. */
const advice = new Map<string, (run: Run) => string | undefined>([
  [
    '57014',
    (run) =>
      isTimeout(run)
        ? 'This page stops a statement after about 20 seconds. SET statement_timeout = 0 lifts that.'
        : undefined,
  ],
  ['25P02', () => 'Run ROLLBACK to end the transaction that failed.'],
  [
    '54001',
    () =>
      'A browser gives Postgres less room for nested calls than a server does. Raising max_stack_depth doesn’t help here.',
  ],
  ['53200', () => 'This page gives Postgres 768 MB, so that a phone can hold it too.'],
]);

/** What a reader can do about an error, where this page knows more than Postgres does. */
export const adviceFor = (run: Run): string | undefined => {
  const { error } = run.reply;

  if (error === undefined) return undefined;

  return /^\s*\\/u.test(run.sql)
    ? 'Commands with a backslash belong to psql, which isn’t here. The tables are users and orders.'
    : advice.get(error.code)?.(run);
};
