/** Moves a clock from 0 to 1, as a run plays from its first event to its last. */
export class Player {
  clock = $state(1);

  isPlaying = $state(false);

  readonly #seconds: number;

  #request = 0;

  constructor(seconds: number) {
    this.#seconds = seconds;
  }

  readonly play = (): void => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.clock = 1;

      return;
    }

    if (this.clock >= 1) this.clock = 0;

    this.isPlaying = true;
    let last = performance.now();

    const step = (now: number): void => {
      this.clock = Math.min(1, this.clock + (now - last) / 1000 / this.#seconds);
      last = now;

      if (this.clock < 1) this.#request = requestAnimationFrame(step);
      else this.isPlaying = false;
    };

    cancelAnimationFrame(this.#request);
    this.#request = requestAnimationFrame(step);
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
