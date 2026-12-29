import type * as Atlas from '@whatthepg/trace/Atlas';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { catalog, initialCatalog, selectFrom, type Relation } from './Catalog.ts';
import type { Branch } from './Differences.ts';
import { canWarmPair, empty, runSQL, shop, snapshot, trial, type Result } from './Execution.ts';
import {
  emptySQL,
  options,
  savedRun,
  variantOf,
  type Pair,
  type Experiment,
  type Side,
} from './Experiments.ts';
import { resolveTarget } from './Tour.ts';

const almost = 99;

// WARNING: this stays below 100%, since some web servers send more bytes than there are to fetch.
const percentOf = (received: number, total: number): number =>
  total === 0 ? 0 : Math.min(almost, Math.floor((received / total) * 100));

export const sides = [0, 1] as const;
export const letter = (side: Side) => (side === 0 ? 'A' : 'B');

class Workspace {
  readonly scenario: Experiment;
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

  constructor(scenario: Experiment) {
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
export class Tracer {
  readonly lab: Lab;
  readonly initial = new Workspace(options[1]);
  readonly workspaces = options.map((scenario, index) =>
    index === 1 ? this.initial : new Workspace(scenario)
  );
  workspace = $state.raw(this.initial);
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
    const workspace = this.workspaces.find((s) => s.scenario.key === name) ?? this.workspaces[0];

    if (!workspace) return;

    if (workspace.sandbox && (workspace.view === 'work' || workspace.view === 'diff'))
      workspace.view = 'rows';
    this.workspace = workspace;
    void this.load(workspace);
  };

  readonly loadExample = (name: string) => {
    if (this.busy) return;
    const workspace = this.workspaces.find((s) => s.scenario.key === name);

    if (!workspace || workspace.sandbox) return;

    if (!workspace.pristine) workspace.clear(workspace.scenario.sql);
    this.workspace = workspace;
    void this.load(workspace);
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
    const workspace = this.workspaces.find((s) => s.scenario.key === name) ?? this.workspaces[0];

    if (!workspace) return;

    if (workspace.sandbox && (workspace.view === 'work' || workspace.view === 'diff'))
      workspace.view = 'rows';
    this.workspace = workspace;

    if (opts?.sql) workspace.text = [...opts.sql];

    if (opts?.side !== undefined) workspace.side = opts.side;

    await this.load(workspace);

    if (opts?.at && this.atlas) {
      const active = workspace.results[workspace.side];

      if (active) {
        const event = await resolveTarget(
          this.lab,
          this.atlas,
          active,
          workspace.scenario.key,
          opts.at
        );

        if (event !== undefined) this.target = { result: active, event };
      }
    }
  };

  readonly load = async (workspace = this.workspace) => {
    const scenario = workspace.scenario;

    if (workspace.sandbox || !scenario.recording) return;

    const missing = sides.filter(
      (side) => !workspace.results[side] && workspace.text[side] === scenario.sql[side]
    );

    if (!missing.length) return;
    const revision = ++workspace.revision;
    workspace.loading = true;
    workspace.problem = '';

    try {
      const [atlas, runs] = await Promise.all([
        this.lab.atlas(),
        this.lab.recording(scenario.recording),
      ]);

      this.atlas = atlas;

      if (workspace.revision !== revision) return;

      for (const side of missing) {
        if (!workspace.results[side]) {
          workspace.put(snapshot(savedRun(scenario, side, runs), scenario.sql[side], side));
        }
      }
    } catch (error) {
      if (workspace.revision === revision)
        workspace.problem =
          error instanceof Error ? error.message : 'Postgres could not run that SQL.';
    } finally {
      if (workspace.revision === revision) workspace.loading = false;
    }
  };

  readonly select = (side: Side) => {
    if (this.busy) return;
    this.workspace.side = side;
    this.workspace.problem = '';
    void this.load();
  };

  readonly jump = (side: Side, branch: Branch) => {
    if (this.busy) return;
    const result = this.workspace.results[side];

    if (!result) return;
    this.workspace.side = side;
    this.workspace.branch = branch;
    this.target = { result, event: branch.values[side].event };
  };

  readonly stop = () => {
    this.#job++;
    this.stage = '';
    this.prefix = '';
    this.workspace.problem = this.workspace.sandbox
      ? 'Stopped. Earlier statements in this script may have completed.'
      : 'Stopped. This experiment starts fresh on the next run.';
    this.lab.stop();

    if (this.workspace.sandbox && this.edited) void this.refreshTables();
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
    const playground = this.workspace.sandbox;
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
    const workspace = this.workspace;
    const job = ++this.#job;
    workspace.revision++;
    workspace.loading = false;
    workspace.problem = '';
    this.stage = 'Starting Postgres';
    const cancelled = () => job !== this.#job;

    const stage = (text: string) => {
      if (!cancelled()) this.stage = text;
    };

    const session = workspace.sandbox ? this.session : trial;

    if (workspace.sandbox) this.edited = true;

    try {
      this.start();
      this.atlas = await this.lab.atlas();
      const sequence = ++workspace.sequence;
      const queue = both && !workspace.sandbox ? sides : [workspace.side];

      for (const side of queue) {
        if (cancelled()) return;
        this.prefix = queue.length === 2 ? letter(side) + ' · ' : '';
        stage('Preparing the query');

        const result = await runSQL(this.lab, {
          session,
          scenario: workspace.scenario,
          side,
          sql: workspace.text[side],
          number: sequence,
          stage,
          isStopped: cancelled,
          allowWarmup: !both || canWarmPair(workspace.scenario, workspace.text),
        });

        if (cancelled()) return;
        workspace.put(result);

        if (result.run.reply.error) {
          workspace.side = side;
          workspace.view = 'rows';
          break;
        }

        if (both) workspace.view = 'work';
        else if (workspace.sandbox) workspace.view = 'rows';
      }
    } catch (error) {
      if (!cancelled())
        workspace.problem =
          error instanceof Error ? error.message : 'Postgres could not run that SQL.';
    } finally {
      if (!cancelled() && workspace.sandbox) {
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
    const workspace = this.workspace;

    if (!workspace.sandbox) {
      workspace.clear(workspace.scenario.sql);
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
      workspace.clear(isEmpty ? emptySQL : workspace.scenario.sql);
    } catch (error) {
      workspace.problem =
        error instanceof Error ? error.message : 'Postgres could not run that SQL.';
    } finally {
      this.stage = '';
    }
  };
}
