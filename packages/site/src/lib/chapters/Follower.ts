import type { Lab } from '#lib/data/Lab.svelte.ts';
import type { Session } from '#lib/run/Session.ts';

/** Keeps a figure's server at the point that the figure shows, so that the next step goes on from there. */
export class Follower {
  readonly #lab: Pick<Lab, 'engine' | 'reset'>;

  readonly #session: Session;

  #isInStep = false;

  constructor(lab: Pick<Lab, 'engine' | 'reset'>, session: Session) {
    this.#lab = lab;
    this.#session = session;
  }

  /** Whether the next step is Postgres' to take. A server that was in step is waited for, as the lab brings it back. */
  readonly canStep = (): boolean => this.#isInStep || this.#lab.engine._tag === 'Ready';

  /** Takes a step on the server, which catches up first if it isn't where the figure is. */
  readonly step = async <A>(catchUp: () => Promise<void>, take: () => Promise<A>): Promise<A> => {
    if (!this.#isInStep) {
      await this.#lab.reset(this.#session);
      await catchUp();
    }

    // WARNING: a step that fails may have changed the server, which then has to start over.
    this.#isInStep = false;

    const result = await take();

    this.#isInStep = true;

    return result;
  };

  /** Tells that the figure went on without the server. */
  readonly leave = (): void => {
    this.#isInStep = false;
  };
}
