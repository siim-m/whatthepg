import * as Lookup from '#lib/chapters/Lookup.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import type { Statement } from '#lib/engine/EngineRpc.ts';
import * as Script from '#lib/run/Script.ts';
import type { Session } from '#lib/run/Session.ts';
import { Task } from '#lib/run/Task.svelte.ts';

// WARNING: the first query of a new server also reads the catalogs, which is ten times the work, so the setup does that.
const session: Session = { name: 'hero', setup: [Lookup.sql] };

// SYNC: Postgres ends every reply with ReadyForQuery, whose last byte is I, T or E for the state of the transaction.
const inFailedTransaction = 'E'.charCodeAt(0);

export type Outcome = Script.Outcome & { readonly statements: number };

/** The server behind the query box. */
export class Shop {
  readonly task = new Task();

  /** Whether something other than plain queries has run on it. */
  mayHaveChanged = $state(false);

  hasStartedOver = $state(false);

  readonly #lab: Lab;

  #isRefusing = false;

  readonly #onOutcome: (outcome: Outcome | undefined) => void;

  /** Hands every outcome out, or undefined when Postgres gave none. */
  constructor(lab: Lab, onOutcome: (outcome: Outcome | undefined) => void) {
    this.#lab = lab;
    this.#onOutcome = onOutcome;
  }

  /** Runs a script and records its last statement. */
  readonly run = (script: string, { isFresh = false } = {}): void => {
    this.task.start(async () => {
      this.hasStartedOver = false;

      if (isFresh && this.mayHaveChanged) await this.#reset();

      const statements = await this.#lab.split(session, script);

      if (statements.length === 0) return;

      try {
        // WARNING: a warm-up that fails starts the server anew, which would hide that a failed transaction refuses everything.
        const outcome = await Script.perform(this.#lab, session, statements, !this.#isRefusing);

        if (outcome === undefined) return;

        this.#isRefusing = outcome.run.parts.reply.at(-1) === inFailedTransaction;

        const failedAt = outcome.stoppedAt ?? statements.length - 1;
        const hasFailed = outcome.run.reply.error !== undefined;

        this.#noteChanges(statements.slice(0, hasFailed ? failedAt : undefined));

        this.#onOutcome({ ...outcome, statements: statements.length });
      } catch (error) {
        this.#noteChanges(statements.slice(0, -1));
        this.#onOutcome(undefined);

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

  readonly #reset = async (): Promise<void> => {
    await this.#lab.reset(session);
    this.mayHaveChanged = false;
    this.#isRefusing = false;
  };

  readonly #noteChanges = (ran: ReadonlyArray<Statement>): void => {
    if (ran.some(({ isRepeatable }) => !isRepeatable)) this.mayHaveChanged = true;
  };
}
