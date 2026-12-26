import type * as Atlas from '@wyq/trace/Atlas';
import * as Lookup from '#lib/chapters/Lookup.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { percentOf } from '#lib/data/Progress.ts';
import type { Pair } from '#lib/run/Decide.ts';
import { Task } from '#lib/run/Task.svelte.ts';
import { Workspace } from './Workspace.svelte.ts';

export const loadExample = async (lab: Lab): Promise<Example> => {
  const [atlas, [whole, decimal]] = await Promise.all([lab.atlas(), lab.recording('lookup')]);

  if (whole === undefined || decimal === undefined) throw new Error('Missing order lookup');

  return new Example(lab, atlas, [whole, decimal]);
};

export const progress = (lab: Lab): string => {
  const status = lab.engine;

  if (status._tag !== 'Downloading') return 'Running in this tab…';

  return status.total === 0
    ? 'Loading Postgres…'
    : `Loading Postgres · ${percentOf(status.received, status.total)}%`;
};

/** Keep the two controlled lookups separate from the editable database in the debugger. */
export class Example {
  readonly lab: Lab;
  readonly atlas: Atlas.Atlas;
  readonly task = new Task();
  pair: Pair;
  side = $state<0 | 1>(0);
  get run() {
    return this.pair[this.side];
  }
  literal = $derived(this.side === 0 ? '42' : '42.0');

  constructor(lab: Lab, atlas: Atlas.Atlas, pair: Pair) {
    this.lab = lab;
    this.atlas = atlas;
    this.pair = $state.raw(pair);
  }

  #workspace: Workspace | undefined;

  get editorRunning() {
    return this.#workspace?.shop.task.isRunning ?? false;
  }

  get workspace() {
    this.#workspace ??= new Workspace(this.lab, this.run);

    return this.#workspace;
  }

  readonly rerun = () => {
    if (this.task.isRunning) return;

    if (this.lab.engine._tag === 'Failed') this.lab.tryAgain();
    else this.lab.wake();
    this.task.start(async () => {
      const session = { name: 'watch-lookup', setup: [] };

      const run = async (sql: string) => {
        const next = await this.lab.run(session, sql, { warmUps: 1 });

        if (next.reply.error) throw new Error(next.reply.error.message);

        return next;
      };

      this.pair = [await run(Lookup.sql), await run(Lookup.decimalSql)];
    });
  };
}
