/** Work for a figure. It can ask whether something newer waits, to stop early or to keep its result to itself. */
export type Job = (isStale: () => boolean) => Promise<void>;

/** Runs one job at a time for a figure. Asked again meanwhile, it runs only the latest once that ends. */
export class Task {
  isRunning = $state(false);

  /** Why the last job failed, in words for the reader. */
  failure = $state<string>();

  #next: Job | undefined;

  #isBusy = false;

  #wait: ReturnType<typeof setTimeout> | undefined;

  /** Starts a job, after `settle` milliseconds in which nothing newer comes. */
  readonly start = (job: Job, settle = 0): void => {
    this.#next = job;
    this.isRunning = true;
    clearTimeout(this.#wait);
    this.#wait = setTimeout(() => void this.#work(), settle);
  };

  /** Drops the job that waits, and tells the one that runs that it is stale. */
  readonly cancel = (): void => {
    clearTimeout(this.#wait);
    this.#next = this.#isBusy ? () => Promise.resolve() : undefined;
    this.isRunning = this.#isBusy;
  };

  readonly #work = async (): Promise<void> => {
    if (this.#isBusy) return;

    this.#isBusy = true;

    while (this.#next !== undefined) {
      const job = this.#next;

      this.#next = undefined;
      this.failure = undefined;

      try {
        await job(() => this.#next !== undefined);
      } catch (error) {
        this.failure = error instanceof Error ? error.message : String(error);
      }
    }

    this.#isBusy = false;
    this.isRunning = false;
  };
}
