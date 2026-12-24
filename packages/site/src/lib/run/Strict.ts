import type { Runner } from './Runner.ts';

/** A runner whose queries reject when Postgres answers with an error, in words for the reader. */
export const strict = (runner: Runner): Runner => ({
  run: async (session, sql, options) => {
    const run = await runner.run(session, sql, options);

    if (run.reply.error !== undefined) {
      throw new Error(`Postgres answered with an error: ${run.reply.error.message}.`);
    }

    return run;
  },
});
