import type * as Atlas from '@whatthepg/trace/Atlas';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { percentOf } from '#lib/data/Progress.ts';
import { catalog, initialCatalog, selectFrom, type Relation } from './Catalog.ts';
import type { Branch } from './Differences.ts';
import { canWarmPair, empty, runSQL, shop, snapshot, trial, type Result } from './Execution.ts';
import {
  emptySQL,
  options,
  savedRun,
  variantOf,
  type Pair,
  type Scenario,
  type Side,
} from './Experiments.ts';
import { resolveTarget } from './Tour.ts';

export const sides = [0, 1] as const;
export const letter = (side: Side) => (side === 0 ? 'A' : 'B');

class Sheet {
  readonly scenario: Scenario;
  side = $state<Side>(0);
  text = $state<[string, string]>(['', '']);
  starter = $state.raw<Pair<string>>(['', '']);
  results = $state.raw<Pair<Result | undefined>>([undefined, undefined]);
  problem = $state('');
  view = $state<'work' | 'rows' | 'plan' | 'diff'>('work');
  branch = $state.raw<Branch>();
  loading = $state(false);
  highlight = '';
  sequence = 0;
  revision = 0;

  constructor(scenario: Scenario) {
    this.scenario = scenario;
    this.side = scenario.key === 'sql' ? 0 : 1;
    this.text = [...scenario.sql];
    this.starter = [...scenario.sql];
  }

  get sandbox() {
    return this.scenario.key === 'sql';
  }
  get result() {
    return this.results[this.side];
  }
  get other() {
    return this.results[this.side === 0 ? 1 : 0];
  }
  get sql() {
    return this.text[this.side];
  }
  set sql(value: string) {
    this.text[this.side] = value;
    this.problem = '';
  }
  get changed() {
    return !!this.result && this.sql !== this.result.sql;
  }
  get pristine() {
    return this.text.every((sql, i) => sql === this.starter[i]);
  }
  get comparable() {
    return this.results.every(
      (result) =>
        result && !result.run.reply.error && !!variantOf(this.scenario.key, result.side, result.sql)
    );
  }

  label(side: Side, sql = this.text[side]) {
    return (
      variantOf(this.scenario.key, side, sql)?.label ??
      (sql === this.scenario.sql[side] ? this.scenario.labels[side] : 'Query ' + letter(side))
    );
  }

  put(result: Result) {
    this.branch = undefined;
    this.results = result.side === 0 ? [result, this.results[1]] : [this.results[0], result];
  }

  clear(text: Pair<string>) {
    this.highlight = '';
    this.branch = undefined;
    this.revision++;
    this.side = this.sandbox ? 0 : 1;
    this.text = [...text];
    this.starter = [...text];
    this.results = [undefined, undefined];
    this.view = this.sandbox ? 'rows' : 'work';
    this.problem = '';
    this.loading = false;
  }
}

/** Each example has independent drafts and recorded runs. Only the playground keeps database edits. */
export class Desk {
  readonly lab: Lab;
  names: Pair<string> | undefined;
  readonly positions = new WeakMap<Result, number>();
  readonly tag = (side: Side) => this.names?.[side] ?? letter(side);
  readonly initial = new Sheet(options[1]);
  readonly sheets = options.map((scenario, index) =>
    index === 1 ? this.initial : new Sheet(scenario)
  );
  sheet = $state.raw(this.initial);
  atlas = $state.raw<Atlas.Atlas>();
  tables = $state.raw<readonly Relation[]>(initialCatalog);
  empty = $state(false);
  edited = $state(false);
  catalogError = $state('');
  stage = $state('');
  prefix = $state('');
  #job = 0;
  target = $state.raw<{ readonly result: Result; readonly event: number }>();

  constructor(lab: Lab) {
    this.lab = lab;
  }

  get session() {
    return this.empty ? empty : shop;
  }
  get busy() {
    return !!this.stage;
  }

  get downloading() {
    return this.lab.engine._tag === 'Downloading';
  }

  get downloadPercent() {
    const engine = this.lab.engine;

    if (engine._tag !== 'Downloading' || engine.total === 0) return undefined;

    return percentOf(engine.received, engine.total);
  }

  get progress() {
    const engine = this.lab.engine;

    if (engine._tag === 'Downloading') {
      return engine.total === 0
        ? 'Loading Postgres…'
        : 'Loading Postgres · ' + percentOf(engine.received, engine.total) + '%';
    }

    return this.prefix + this.stage + '…';
  }

  readonly open = (name: string | null) => {
    if (this.busy) return;
    const sheet = this.sheets.find((s) => s.scenario.key === name) ?? this.sheets[0];

    if (!sheet) return;

    if (sheet.sandbox && (sheet.view === 'work' || sheet.view === 'diff')) sheet.view = 'rows';
    this.sheet = sheet;
    void this.load(sheet);
  };

  readonly loadExample = (name: string) => {
    if (this.busy) return;
    const sheet = this.sheets.find((s) => s.scenario.key === name);

    if (!sheet || sheet.sandbox) return;

    if (!sheet.pristine) sheet.clear(sheet.scenario.sql);
    this.sheet = sheet;
    void this.load(sheet);
  };

  readonly openAt = async (
    name: string | null,
    opts?: {
      readonly side?: Side | undefined;
      readonly at?: string | undefined;
      readonly sql?: Pair<string> | undefined;
    }
  ) => {
    if (this.busy) return;
    const sheet = this.sheets.find((s) => s.scenario.key === name) ?? this.sheets[0];

    if (!sheet) return;

    if (sheet.sandbox && (sheet.view === 'work' || sheet.view === 'diff')) sheet.view = 'rows';
    this.sheet = sheet;

    if (opts?.sql) sheet.text = [...opts.sql];

    if (opts?.side !== undefined) sheet.side = opts.side;

    await this.load(sheet);

    if (opts?.at && this.atlas) {
      const active = sheet.results[sheet.side];

      if (active) {
        const event = await resolveTarget(
          this.lab,
          this.atlas,
          active,
          sheet.scenario.key,
          opts.at
        );

        if (event !== undefined) this.target = { result: active, event };
      }
    }
  };

  readonly load = async (sheet = this.sheet) => {
    const scenario = sheet.scenario;

    if (sheet.sandbox || !scenario.recording) return;

    const missing = sides.filter(
      (side) => !sheet.results[side] && sheet.text[side] === scenario.sql[side]
    );

    if (!missing.length) return;
    const revision = ++sheet.revision;
    sheet.loading = true;
    sheet.problem = '';

    try {
      const [atlas, runs] = await Promise.all([
        this.lab.atlas(),
        this.lab.recording(scenario.recording),
      ]);

      this.atlas = atlas;

      if (sheet.revision !== revision) return;

      for (const side of missing) {
        if (!sheet.results[side]) {
          sheet.put(snapshot(savedRun(scenario, side, runs), scenario.sql[side], side));
        }
      }
    } catch (error) {
      if (sheet.revision === revision)
        sheet.problem = error instanceof Error ? error.message : 'Postgres could not run that SQL.';
    } finally {
      if (sheet.revision === revision) sheet.loading = false;
    }
  };

  readonly select = (side: Side) => {
    if (this.busy) return;
    this.sheet.side = side;
    this.sheet.problem = '';
    void this.load();
  };

  readonly jump = (side: Side, branch: Branch) => {
    if (this.busy) return;
    const result = this.sheet.results[side];

    if (!result) return;
    this.sheet.side = side;
    this.sheet.branch = branch;
    this.target = { result, event: branch.values[side].event };
  };

  readonly stop = () => {
    this.#job++;
    this.stage = '';
    this.prefix = '';
    this.sheet.problem = this.sheet.sandbox
      ? 'Stopped. Earlier statements in this script may have completed.'
      : 'Stopped. This experiment starts fresh on the next run.';
    this.lab.stop();

    if (this.sheet.sandbox && this.edited) void this.refreshTables();
  };

  readonly refreshTables = async (job = this.#job) => {
    const session = this.session;

    try {
      const tables = await catalog(this.lab, session);

      if (job !== this.#job || this.session !== session) return;
      this.tables = tables;
      this.catalogError = '';
    } catch {
      if (job === this.#job)
        this.catalogError =
          'Couldn’t read the latest tables. If a transaction failed, run ROLLBACK and try again.';
    }
  };

  readonly preview = async (table: Relation) => {
    if (this.busy) return;
    const job = ++this.#job;
    const playground = this.sheet.sandbox;
    const session = playground ? this.session : trial;
    this.stage = 'Reading ' + table.name;

    try {
      this.start();

      if (!playground) await this.lab.reset(session);

      if (job !== this.#job) return;
      const run = await this.lab.run(session, selectFrom(table), { isRecorded: false });

      if (job !== this.#job) return;

      if (run.reply.error) throw new Error(run.reply.error.message);

      return run.reply.results.at(-1);
    } finally {
      if (job === this.#job) this.stage = '';
    }
  };

  private start() {
    if (this.lab.engine._tag === 'Failed') this.lab.tryAgain();
    else this.lab.wake();
  }

  readonly execute = async (both = false) => {
    if (this.busy) return;
    const sheet = this.sheet;
    const job = ++this.#job;
    sheet.revision++;
    sheet.loading = false;
    sheet.problem = '';
    this.stage = 'Starting Postgres';
    const cancelled = () => job !== this.#job;

    const stage = (text: string) => {
      if (!cancelled()) this.stage = text;
    };

    const session = sheet.sandbox ? this.session : trial;

    if (sheet.sandbox) this.edited = true;

    try {
      this.start();
      this.atlas = await this.lab.atlas();
      const sequence = ++sheet.sequence;
      const queue = both && !sheet.sandbox ? sides : [sheet.side];

      for (const side of queue) {
        if (cancelled()) return;
        this.prefix = queue.length === 2 ? letter(side) + ' · ' : '';
        stage('Preparing the query');

        const result = await runSQL(this.lab, {
          session,
          scenario: sheet.scenario,
          side,
          sql: sheet.text[side],
          number: sequence,
          stage,
          isStopped: cancelled,
          allowWarmup: !both || canWarmPair(sheet.scenario, sheet.text),
        });

        if (cancelled()) return;
        sheet.put(result);

        if (result.run.reply.error) {
          sheet.side = side;
          sheet.view = 'rows';
          break;
        }

        if (both) sheet.view = 'work';
        else if (sheet.sandbox) sheet.view = 'rows';
      }
    } catch (error) {
      if (!cancelled())
        sheet.problem = error instanceof Error ? error.message : 'Postgres could not run that SQL.';
    } finally {
      if (!cancelled() && sheet.sandbox) {
        stage('Reading tables');
        await this.refreshTables(job);
      }

      if (!cancelled()) {
        this.stage = '';
        this.prefix = '';
      }
    }
  };

  readonly reset = async (isEmpty: boolean) => {
    if (this.busy) return;
    const sheet = this.sheet;

    if (!sheet.sandbox) {
      sheet.clear(sheet.scenario.sql);
      await this.load();

      return;
    }

    this.stage = 'Resetting your database';

    try {
      if (this.edited) await this.lab.reset(this.session);
      this.edited = false;
      this.empty = isEmpty;
      this.tables = isEmpty ? [] : initialCatalog;
      this.catalogError = '';
      sheet.clear(isEmpty ? emptySQL : sheet.scenario.sql);
    } catch (error) {
      sheet.problem = error instanceof Error ? error.message : 'Postgres could not run that SQL.';
    } finally {
      this.stage = '';
    }
  };
}
