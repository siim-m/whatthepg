import type { Statement } from '#lib/engine/EngineRpc.ts';

/** A script with nothing in it but comments and semicolons. */
export class NothingToRun extends Error {
  constructor(message = 'There is nothing to run.') {
    super(message);
  }
}

/** Whether running it a few times first changes nothing but the caches. */
export const canWarmUp = ({ sql, isRepeatable }: Statement): boolean =>
  isRepeatable && !/\bpg_sleep/iu.test(sql);
