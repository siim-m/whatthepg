import type { Lab } from '#lib/data/Lab.svelte.ts';
import { type Job, Task } from '#lib/run/Task.svelte.ts';
import * as NextPage from './NextPage.ts';
import * as Visit from './Visit.ts';

const recordedPagesPerSecond = 200;

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

const millisecondsBetweenShown = (): number =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 1000 : 200;

/** Turns the pages of the list one by one, by asking Postgres or, until it is there, from the recording. */
export class PageTurner {
  readonly pageCount: number;

  readonly task = new Task();

  /** What is on the screen, which lags a little behind while many pages are turned. */
  shown = $state.raw<Visit.Visit>(Visit.begin('country', false));

  isTurningAll = $state(false);

  readonly #lab: Lab;

  readonly #facts: NextPage.Facts;

  readonly #people: ReadonlyMap<number, NextPage.Person>;

  #visit: Visit.Visit;

  #wanted = 1;

  #restarts = 0;

  constructor(lab: Lab, facts: NextPage.Facts) {
    this.#lab = lab;
    this.#facts = facts;
    this.#people = new Map(facts.people.map((person) => [person[0], person]));
    this.pageCount = facts.byCountry.length;
    this.#visit = Visit.turn(this.shown, this.#recorded('country', 1));
    this.shown = this.#visit;
  }

  readonly next = (): void => {
    this.#turnTo((this.task.isRunning ? this.#wanted : this.#visit.page) + 1);
  };

  readonly all = (): void => {
    this.isTurningAll = true;
    this.#turnTo(this.pageCount);
  };

  readonly stop = (): void => {
    this.#wanted = 0;
  };

  /** Goes back to page 1, which can come in another order. */
  readonly restart = (order: NextPage.Order): void => {
    this.#restarts += 1;
    this.isTurningAll = false;
    this.#visit = Visit.begin(order, false);
    this.shown = this.#visit;
    this.#turnTo(1);
  };

  #turnTo(page: number): void {
    this.#wanted = Math.min(page, this.pageCount);
    this.task.start(this.#work);
  }

  // WARNING: pages from the recording are asked for again once Postgres is there, so that a visit is never half of each.
  readonly #work: Job = async () => {
    const restarts = this.#restarts;
    const { order, isLive, page: from } = this.#visit;
    const isReady = this.#lab.engine._tag === 'Ready';
    let visit = isReady && !isLive ? Visit.begin(order, true) : this.#visit;
    let shownAt = performance.now();

    try {
      while (visit.page < this.#wanted) {
        const rows = await this.#read(visit);

        if (restarts !== this.#restarts) return;

        visit = Visit.turn(visit, rows);

        if (visit.page < from) continue;

        this.#visit = visit;

        if (performance.now() - shownAt < millisecondsBetweenShown()) continue;

        shownAt = performance.now();
        this.shown = visit;
      }
    } finally {
      if (restarts === this.#restarts) {
        this.shown = this.#visit;
        this.isTurningAll = false;
      }
    }
  };

  readonly #read = async ({
    order,
    isLive,
    page,
  }: Visit.Visit): Promise<ReadonlyArray<NextPage.Person>> => {
    if (isLive) return NextPage.ask(this.#lab, page + 1, order);

    await pause(1000 / recordedPagesPerSecond);

    return this.#recorded(order, page + 1);
  };

  #recorded(order: NextPage.Order, page: number): ReadonlyArray<NextPage.Person> {
    const { people, byCountry } = this.#facts;

    return order === 'country'
      ? (byCountry[page - 1] ?? []).flatMap((id) => {
          const person = this.#people.get(id);

          return person === undefined ? [] : [person];
        })
      : people.slice((page - 1) * NextPage.pageSize, page * NextPage.pageSize);
  }
}
