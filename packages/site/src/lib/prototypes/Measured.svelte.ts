import type { Lab } from '#lib/data/Lab.svelte.ts';
import { Task } from '#lib/run/Task.svelte.ts';
import type { Readings, Story } from './Stories.ts';

/** A story's numbers: from when the site was built until Postgres has measured them in this tab. */
export class Measured {
  readonly task = new Task();

  readonly #lab: Lab;

  #live = $state.raw<{ readonly story: Story; readonly readings: Readings }>();

  constructor(lab: Lab) {
    this.#lab = lab;
  }

  readonly readingsOf = (story: Story): Readings =>
    this.isLive(story) ? (this.#live?.readings ?? story.readings) : story.readings;

  readonly isLive = (story: Story): boolean => this.#live?.story === story;

  /** Asks Postgres, as soon as it is there. */
  readonly run = (story: Story): void => {
    if (this.#lab.engine._tag === 'Failed') this.#lab.tryAgain();
    else this.#lab.wake();

    this.task.start(async (isStale) => {
      const readings = await story.run(this.#lab);

      if (!isStale()) this.#live = { story, readings };
    });
  };
}

/** Calls back once the page has been drawn and the browser has nothing better to do. */
export const whenIdle = (work: () => void): (() => void) => {
  const settle = 1200;
  const timer = setTimeout(work, settle);

  return () => clearTimeout(timer);
};
