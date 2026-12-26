import { createContext } from 'svelte';
import type { Facts } from '#lib/chapters/Lookup.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { Experiment, type Lesson } from '#lib/limit/Experiment.svelte.ts';
import type { Sample } from '#lib/limit/Model.ts';

interface Navigation {
  readonly push: (position: number) => void;
  readonly back: (distance: number) => void;
  readonly openEditor: () => void;
}

/** One tab keeps the same editor and live runs when a reader follows a link to the explanation. */
export class Guide {
  readonly #lessons: Readonly<Record<Lesson | 'home', Experiment>>;
  readonly write: (sql: string, replace: boolean) => void;

  constructor(lab: Lab, shop: Sample, lookup: Facts, navigation: Navigation) {
    this.write = (sql, replace) => {
      this.get('sql').prepareEditor(sql, replace);
      navigation.openEditor();
    };

    const create = (name: Lesson) =>
      new Experiment(lab, shop, name, lookup, {
        push: navigation.push,
        back: navigation.back,
        write: this.write,
      });

    // WARNING: Creating lessons in individual pages freezes their derived values when the page unmounts.
    this.#lessons = {
      home: create('limit'),
      limit: create('limit'),
      lookup: create('lookup'),
      pages: create('pages'),
      sql: create('sql'),
    };
  }

  readonly get = (name: Lesson | 'home'): Experiment => this.#lessons[name];
}

export const [getGuide, setGuide] = createContext<Guide>();
