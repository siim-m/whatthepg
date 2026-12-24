import * as Lookup from '#lib/chapters/Lookup.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import type { Statement } from '#lib/engine/EngineRpc.ts';
import * as Script from '#lib/run/Script.ts';
import type { Session } from '#lib/run/Session.ts';
import { Task } from '#lib/run/Task.svelte.ts';

// WARNING: the first query of a new server also reads the catalogs, which is ten times the work, so the setup does that.
const session: Session = { name: 'hero', setup: [Lookup.sql] };

export type Outcome = Script.Outcome & { readonly statements: number };

/** The server behind the query box. */
export class Shop {
  readonly task = new Task();

  /** Whether something other than plain queries has run on it. */
  mayHaveChanged = $state(false);

  hasStartedOver = $state(false);

  /** The script that runs as soon as Postgres is there, or would have if it had come. */
  waiting = $state<string>();

  readonly #lab: Lab;

  readonly #onOutcome: (outcome: Outcome | undefined) => void;

  /** Hands every outcome out, or undefined when Postgres was there and gave none. */
  constructor(lab: Lab, onOutcome: (outcome: Outcome | undefined) => void) {
    this.#lab = lab;
    this.#onOutcome = onOutcome;
  }

  /** Runs a script and records its last statement, once Postgres is there. */
  readonly run = (script: string, { isFresh = false } = {}): void => {
    this.waiting = script;
    this.task.start(async (isStale) => {
      this.hasStartedOver = false;

      try {
        if (isFresh && this.mayHaveChanged) await this.#reset();

        const statements = await this.#take(script);

        if (!isStale()) await this.#perform(statements);
      } catch (error) {
        if (this.waiting === undefined) this.#onOutcome(undefined);

        throw error;
      }
    });
  };

  /** Puts the data back as it was. */
  readonly startOver = (): void => {
    this.task.start(async () => {
      await this.#reset();
      this.hasStartedOver = true;
    });
  };

  readonly #take = async (script: string): Promise<ReadonlyArray<Statement>> => {
    const statements = script.trim() === '' ? [] : await this.#lab.split(session, script);

    this.waiting = undefined;

    if (statements.length === 0) throw new Script.NothingToRun();

    return statements;
  };

  readonly #perform = async (statements: ReadonlyArray<Statement>): Promise<void> => {
    try {
      const outcome = await Script.perform(this.#lab, session, statements, true);

      if (outcome === undefined) return;

      const failedAt = outcome.stoppedAt ?? statements.length - 1;
      const hasFailed = outcome.run.reply.error !== undefined;

      this.#noteChanges(statements.slice(0, hasFailed ? failedAt : undefined));
      this.#onOutcome({ ...outcome, statements: statements.length });
    } catch (error) {
      this.#noteChanges(statements.slice(0, -1));

      throw error;
    }
  };

  readonly #reset = async (): Promise<void> => {
    await this.#lab.reset(session);
    this.mayHaveChanged = false;
  };

  readonly #noteChanges = (ran: ReadonlyArray<Statement>): void => {
    if (ran.some(({ isRepeatable }) => !isRepeatable)) this.mayHaveChanged = true;
  };
}
