import type { Atlas } from '@wyq/trace/Atlas';
import { maxLimit } from '#lib/chapters/LimitCliff.ts';
import type { Facts as LookupFacts } from '#lib/chapters/Lookup.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { percentOf } from '#lib/data/Progress.ts';
import { Desk } from '#lib/debugger/Desk.svelte.ts';
import { runSQL, trial, type Result } from '#lib/debugger/Execution.ts';
import type { Pair, Side } from '#lib/debugger/Experiments.ts';
import type { Topic } from '#lib/debugger/Verification.ts';
import {
  lookup,
  pagination,
  lookupSQL,
  sortedPages,
  detailOf,
  type Detail,
} from '#lib/guide/Examples.ts';
import type { RecordOfRun } from './History.ts';
import {
  analyze,
  evidenceOf,
  example,
  liveLimit,
  loadSaved,
  newestFirst,
  type Evidence,
  type Sample,
} from './Model.ts';
import { Notebook } from './Notebook.svelte.ts';

export type Lesson = 'limit' | 'lookup' | 'pages' | 'sql';

export type Step =
  | 'question'
  | 'outcome'
  | 'orders'
  | 'costs'
  | 'final'
  | 'challenge'
  | 'try'
  | 'sql';

export type Panel = Topic | 'sample' | 'tables' | 'empty' | 'reset' | 'query' | 'costs' | 'reason';

export interface Inspection {
  readonly desk: Desk;
  readonly atlas: Atlas;
}

interface View {
  readonly step: Step;
  readonly inspection?: Inspection;
}

interface Navigation {
  readonly write: (sql: string, replace: boolean) => void;
  readonly push: (position: number) => void;
  readonly back: (distance: number) => void;
}

export class Experiment {
  readonly name: Lesson;
  readonly scenario;
  readonly lookup: LookupFacts;
  readonly lab: Lab;
  readonly sample: Sample;
  readonly workspace: Desk;
  readonly catalog: Desk;
  readonly limits = new Notebook(false);
  readonly queries = new Notebook(true);
  readonly #views: View[];
  readonly #navigation: Navigation;
  #position = 0;
  step = $state<Step>('question');
  panel = $state<Panel>();
  inspection = $state.raw<Inspection>();
  atlas = $state.raw<Atlas>();
  pair = $state.raw<Pair<Result>>();
  proof = $state.raw<Evidence>();
  side = $state<Side>(1);
  proofError = $state('');
  pendingProof = $state(false);
  stage = $state('');
  details = $state.raw<Pair<Detail | undefined>>();
  reversed = $state.raw<Result>();
  fixed = $state.raw<Pair<Result>>();
  lookupId = $state<number | undefined>(42);
  submitted = $state(42);
  error = $state('');
  offerExample = $state(false);
  openingExample = $state(false);
  limit = $state<number | undefined>(1);
  #loadingSaved = false;
  #task = 0;
  #load = 0;
  #sequence = 0;
  #draftStarted = false;
  replaced = $state<{ before: string; after: string }>();
  report = $derived.by(() =>
    this.name === 'limit' && this.pair ? analyze(this.pair, this.sample) : undefined
  );

  constructor(lab: Lab, sample: Sample, name: Lesson, facts: LookupFacts, navigation: Navigation) {
    this.name = name;
    this.lookup = facts;
    this.scenario = { lookup, pages: pagination, limit: example, sql: example }[name];
    this.step = name === 'sql' ? 'sql' : 'question';
    this.#views = [{ step: this.step }];
    this.#navigation = navigation;
    this.lab = lab;
    this.sample = sample;
    this.workspace = new Desk(lab);
    this.catalog = new Desk(lab);
    this.workspace.open('sql');

    if (name === 'sql') this.workspace.sheet.sql = example.sql[0];
  }

  get busy() {
    return !!this.stage || this.workspace.busy || this.catalog.busy;
  }
  get progress() {
    const engine = this.lab.engine;

    if (engine._tag === 'Downloading' && !this.#loadingSaved)
      return engine.total > 0
        ? 'Loading Postgres · ' + percentOf(engine.received, engine.total) + '%'
        : 'Loading Postgres…';

    return this.#loadingSaved ? 'Opening saved results…' : 'Running in this tab…';
  }
  get labels(): Pair<string> {
    if (this.name === 'lookup') return [String(this.submitted), this.submitted + '.0'];

    return this.scenario.labels;
  }
  get steps(): readonly Step[] {
    if (this.name === 'lookup') return ['question', 'outcome', 'orders'];

    if (this.name === 'pages') return ['question', 'outcome', 'challenge'];

    return ['question', 'outcome', 'orders', 'costs', 'challenge'];
  }
  get validId() {
    const n = this.lookupId;

    return n !== undefined && Number.isInteger(n) && n >= 1 && n <= this.sample.orders;
  }
  get saved() {
    return !!this.pair && !this.pair[0].run.isLive;
  }

  /** Only a position goes into browser history. The SQL, recordings and database stay in memory. */
  readonly restore = (position: number) => {
    const view = this.#views[position];

    if (!view || this.#position === position) return;

    if (this.busy) this.stop();
    this.#position = position;
    this.error = '';
    this.panel = undefined;
    this.step = view.step;
    this.inspection = view.inspection;
  };

  private visit(view: View) {
    this.#views.length = this.#position + 1;
    this.#views.push(view);
    this.restore(this.#position + 1);
    this.#navigation.push(this.#position);
  }

  readonly go = (step: Step) => {
    if (this.busy || (this.step === step && !this.inspection)) return;
    const previous = this.#views.findIndex((v) => v.step === step && !v.inspection);

    if (previous >= 0 && previous < this.#position) {
      this.#navigation.back(this.#position - previous);

      return;
    }

    this.visit({ step });
  };
  readonly back = () => {
    if (!this.busy && this.#position > 0) this.#navigation.back(1);
  };

  readonly write = (request?: string) => {
    if (this.busy) return;
    const n = this.limit;

    const sql =
      this.step === 'try' && n && Number.isInteger(n) && n > 0 && n <= maxLimit
        ? liveLimit(n)
        : (this.pair?.[this.side].sql ?? this.scenario.sql[0]);

    this.panel = undefined;
    this.#navigation.write(request ?? sql, !!request);
  };

  readonly prepareEditor = (sql: string, replace: boolean) => {
    const sheet = this.workspace.sheet;

    if (!this.#draftStarted && !this.workspace.edited && sheet.sql === example.sql[0])
      sheet.sql = sql;
    else if (replace && sheet.sql !== sql) this.loadDraft(sql);
    this.#draftStarted = true;
  };

  readonly stop = () => {
    if (this.workspace.busy) {
      this.workspace.stop();

      return;
    }

    if (this.catalog.busy) {
      this.catalog.stop();

      return;
    }

    this.#task++;
    this.stage = '';
    this.error = 'Stopped. Your last completed results are unchanged.';

    if (!this.#loadingSaved) this.lab.stop();
    this.#loadingSaved = false;
  };

  private begin() {
    this.error = '';
    this.stage = 'Starting Postgres';

    if (this.lab.engine._tag === 'Failed') this.lab.tryAgain();
    else this.lab.wake();

    return ++this.#task;
  }

  private execute(side: Side, sql: string, task: number) {
    this.stage = 'Preparing the query';

    return runSQL(this.lab, {
      session: trial,
      scenario: this.scenario,
      side,
      sql,
      number: this.#sequence,
      allowWarmup: true,
      stage: () => undefined,
      isStopped: () => task !== this.#task,
    });
  }

  private async runPair(statements: Pair<string>, task: number): Promise<Pair<Result>> {
    const first = await this.execute(0, statements[0], task);

    if (task !== this.#task) throw new Error('Stopped.');

    if (first.run.reply.error) throw new Error(first.run.reply.error.message);
    const second = await this.execute(1, statements[1], task);

    if (second.run.reply.error) throw new Error(second.run.reply.error.message);

    return [first, second];
  }

  private async perform(operation: (atlas: Atlas, task: number) => Promise<void>, saved = false) {
    if (this.busy) return;
    this.offerExample = false;
    const task = saved ? ++this.#task : this.begin();
    this.error = '';
    this.#loadingSaved = saved;

    if (saved) this.stage = 'Opening saved runs';
    else this.#sequence++;

    try {
      const atlas = await this.lab.atlas();

      if (task === this.#task) await operation(atlas, task);
    } catch (error) {
      if (task === this.#task) {
        this.error = error instanceof Error ? error.message : 'Couldn’t open this result.';
        this.offerExample = !saved && this.step === 'question';
      }
    } finally {
      if (task === this.#task) {
        this.#loadingSaved = false;
        this.stage = '';
      }
    }
  }

  readonly openExample = async (side: Side, event: number) => {
    if (this.busy) return;
    this.openingExample = true;
    await this.perform(async (atlas, task) => {
      const pair = await loadSaved(this.lab);

      if (task !== this.#task) return;
      this.atlas = atlas;
      this.stage = '';
      this.inspect(pair, side, example.labels, event);
    }, true);
  };

  readonly compare = async (recorded = false) => {
    if (this.busy) return;
    this.openingExample = false;

    if (this.name === 'lookup' && !recorded && !this.validId) return;
    const id = recorded ? 42 : (this.lookupId ?? 42);
    const statements = this.name === 'lookup' ? lookupSQL(id) : this.scenario.sql;
    await this.perform(async (atlas, task) => {
      const pair = recorded
        ? await loadSaved(this.lab, this.scenario)
        : await this.runPair(statements, task);

      if (task !== this.#task) return;
      this.pair = pair;
      this.submitted = id;
      this.lookupId = id;
      this.side = 1;
      this.atlas = atlas;
      this.fixed = undefined;
      this.reversed = undefined;

      if (this.name === 'limit') this.limits.compare(atlas, pair);
      this.stage = '';
      this.go('outcome');
      void this.prove();
    }, recorded);
  };

  readonly tryChallenge = async () => {
    if (this.name !== 'limit' && this.name !== 'pages') return;
    await this.perform(async (atlas, task) => {
      if (this.name === 'pages') {
        const pair = await this.runPair(sortedPages, task);

        if (task === this.#task) this.fixed = pair;
      } else {
        const result = await this.execute(1, newestFirst, task);

        if (result.run.reply.error) throw new Error(result.run.reply.error.message);

        if (task === this.#task) this.reversed = result;
      }

      if (task === this.#task) this.atlas = atlas;
    });
  };

  readonly prove = async () => {
    const pair = this.pair;
    const atlas = this.atlas;

    if (!pair || !atlas) return;
    const load = ++this.#load;
    this.proof = undefined;
    this.details = undefined;
    this.proofError = '';
    this.pendingProof = true;

    try {
      const name = this.name;

      if (name === 'pages' || name === 'lookup') {
        const [left, right] = await Promise.all([
          detailOf(this.lab, atlas, pair[0], name, 0),
          detailOf(this.lab, atlas, pair[1], name, 1),
        ]);

        if (load !== this.#load) return;
        this.details = [left, right];

        if (!left || !right)
          this.proofError =
            'This recording doesn’t show both comparisons. You can still inspect the results.';

        return;
      }

      const result = await evidenceOf(this.lab, atlas, pair);

      if (load !== this.#load) return;
      this.proof = result;

      if (!result)
        this.proofError =
          'The recording doesn’t contain both comparisons. You can still inspect the plan.';
    } catch {
      if (load === this.#load) this.proofError = 'Couldn’t load the Postgres source.';
    } finally {
      if (load === this.#load) this.pendingProof = false;
    }
  };

  readonly tryLimit = async (value = this.limit) => {
    if (
      this.busy ||
      value === undefined ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > maxLimit
    )
      return;
    this.limit = value;
    await this.perform(async (atlas, task) => {
      const result = await this.execute(1, liveLimit(value), task);

      if (task !== this.#task) return;

      if (result.run.reply.error) throw new Error(result.run.reply.error.message);
      this.atlas = atlas;
      this.limits.append(atlas, result);
    });
  };

  readonly loadDraft = (sql: string) => {
    if (this.busy) return;
    const sheet = this.workspace.sheet;
    this.replaced = { before: sheet.sql, after: sql };
    sheet.sql = sql;
  };

  readonly undoLoad = () => {
    if (this.busy || !this.replaced) return;
    this.workspace.sheet.sql = this.replaced.before;
    this.replaced = undefined;
  };

  readonly runDraft = async () => {
    if (this.busy) return;
    this.replaced = undefined;
    const desk = this.workspace;
    const before = desk.sheet.result;
    await desk.execute();
    const result = desk.sheet.result;

    if (!result || result === before || result.run.reply.error || !desk.atlas) return;
    this.atlas = desk.atlas;
    this.queries.append(desk.atlas, result);
  };

  readonly reset = async (empty: boolean) => {
    if (this.busy) return;
    this.panel = undefined;
    this.replaced = undefined;
    await this.workspace.reset(empty);

    if (!this.workspace.sheet.problem) {
      this.queries.clear();
      const last = this.#views.at(-1);

      if (last?.inspection && last.step === 'sql') this.#views.pop();
    }

    this.#draftStarted = true;
  };

  private inspect(
    results: Pair<Result | undefined>,
    side: Side,
    names: Pair<string>,
    event?: number,
    play = false
  ) {
    const atlas = this.atlas;
    const chosen = results[side];

    if (!atlas || !chosen || this.busy) return;
    const desk = new Desk(this.lab);
    desk.names = names;
    desk.playOnOpen = play;
    desk.atlas = atlas;
    const name = this.name;
    const sheet = desk.sheets.find((item) => item.scenario.key === name);

    if (!sheet) return;
    desk.sheet = sheet;
    sheet.results = results;
    sheet.side = side;
    sheet.text = [results[0]?.sql ?? '', results[1]?.sql ?? ''];

    if (event !== undefined) desk.target = { result: chosen, event };

    this.visit({ step: this.step, inspection: { desk, atlas } });
  }

  readonly watch = () => {
    if (this.pair) this.inspect(this.pair, 1, this.labels, undefined, true);
  };

  readonly inspectStep = (side: Side, event?: number) => {
    if (this.pair) this.inspect(this.pair, side, this.labels, event);
  };

  readonly inspectChallenge = () => {
    if (this.fixed) this.inspect(this.fixed, 1, pagination.labels, undefined, true);
    else if (this.reversed && this.pair)
      this.inspect(
        [this.pair[0], this.reversed],
        1,
        ['Oldest first', 'Newest first'],
        undefined,
        true
      );
  };

  readonly inspectRecord = (book: Notebook, record: RecordOfRun, event?: number) => {
    const current = book.open(record);

    if (!current) return;
    const other = book.reference;
    const base = other && book.open(other);

    if (!other || !base) {
      this.inspect(
        [{ ...current, side: 0 }, undefined],
        0,
        [record.title, ''],
        event,
        event === undefined
      );

      return;
    }

    const label = (item: RecordOfRun) =>
      record.title === other.title ? 'Run ' + item.id : item.title;

    this.inspect(
      [
        { ...base, side: 0 },
        { ...current, side: 1 },
      ],
      1,
      [label(other), label(record)],
      event,
      event === undefined
    );
  };
}
