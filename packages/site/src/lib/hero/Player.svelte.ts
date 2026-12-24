const longestStep = 0.5;

/** Moves a clock from 0 to 1, as a run plays from its first event to its last. */
export class Player {
  clock = $state(1);

  isPlaying = $state(false);

  readonly #seconds: number;

  #request = 0;

  constructor(seconds: number) {
    this.#seconds = seconds;
  }

  /** Plays from where the clock stands, or from the start once it has reached the end. */
  readonly play = (): void => {
    if (this.clock >= 1) this.clock = 0;

    this.isPlaying = true;
    let last = performance.now();

    const step = (now: number): void => {
      const passed = Math.min(longestStep, (now - last) / 1000);

      this.clock = Math.min(1, this.clock + passed / this.#seconds);
      last = now;

      if (this.clock < 1) this.#request = requestAnimationFrame(step);
      else this.isPlaying = false;
    };

    cancelAnimationFrame(this.#request);
    this.#request = requestAnimationFrame(step);
  };

  /** Plays a new run without being asked, or shows its end to readers who prefer less motion. */
  readonly show = (): void => {
    this.seek(1);

    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.play();
  };

  readonly pause = (): void => {
    cancelAnimationFrame(this.#request);
    this.isPlaying = false;
  };

  readonly seek = (clock: number): void => {
    this.pause();
    this.clock = clock;
  };
}
