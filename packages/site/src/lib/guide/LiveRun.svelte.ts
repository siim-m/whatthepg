import type * as Atlas from '@whatthepg/trace/Atlas';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { percentOf } from '#lib/data/Progress.ts';
import { runSQL, trial, type Result } from '#lib/debugger/Execution.ts';
import type { Pair, Scenario, Side } from '#lib/debugger/Experiments.ts';

/** Small live-execution controller shared by story pages. */
export class LiveRunner {
  readonly lab: Lab;
  busy = $state(false);
  stage = $state('');
  error = $state('');
  atlas = $state.raw<Atlas.Atlas>();
  #task = 0;

  constructor(lab: Lab) {
    this.lab = lab;
  }

  get progress() {
    const engine = this.lab.engine;

    if (engine._tag === 'Downloading') {
      return engine.total > 0
        ? 'Loading Postgres · ' + percentOf(engine.received, engine.total) + '%'
        : 'Loading Postgres…';
    }

    return this.stage || 'Running…';
  }

  readonly stop = () => {
    this.#task++;
    this.busy = false;
    this.stage = '';
    this.error = 'Stopped.';
    this.lab.stop();
  };

  readonly run = async <A>(
    work: (atlas: Atlas.Atlas, task: number) => Promise<A>
  ): Promise<A | undefined> => {
    if (this.busy) return undefined;
    const task = ++this.#task;
    this.busy = true;
    this.error = '';
    this.stage = 'Starting Postgres…';

    if (this.lab.engine._tag === 'Failed') this.lab.tryAgain();
    else this.lab.wake();

    try {
      const atlas = await this.lab.atlas();

      if (task !== this.#task) return undefined;
      this.atlas = atlas;

      return await work(atlas, task);
    } catch (err) {
      if (task === this.#task) {
        this.error = err instanceof Error ? err.message : 'Postgres could not run that query.';
      }

      return undefined;
    } finally {
      if (task === this.#task) {
        this.busy = false;
        this.stage = '';
      }
    }
  };

  readonly runOne = (
    scenario: Scenario,
    side: Side,
    sql: string,
    task: number,
    allowWarmup = true
  ) =>
    runSQL(this.lab, {
      session: trial,
      scenario,
      side,
      sql,
      number: task,
      allowWarmup,
      stage: (text) => {
        if (task === this.#task) this.stage = text + '…';
      },
      isStopped: () => task !== this.#task,
    });

  readonly runPair = async (
    scenario: Scenario,
    statements: Pair<string> = scenario.sql,
    allowWarmup = true
  ): Promise<Pair<Result> | undefined> =>
    this.run(async (_atlas, task) => {
      const first = await this.runOne(scenario, 0, statements[0], task, allowWarmup);

      if (task !== this.#task) return undefined;

      if (first.run.reply.error) throw new Error(first.run.reply.error.message);
      const second = await this.runOne(scenario, 1, statements[1], task, allowWarmup);

      if (task !== this.#task) return undefined;

      if (second.run.reply.error) throw new Error(second.run.reply.error.message);

      return [first, second] as const;
    });
}
