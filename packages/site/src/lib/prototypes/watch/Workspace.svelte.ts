import { sqlFor } from '#lib/chapters/LimitCliff.ts';
import * as Lookup from '#lib/chapters/Lookup.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { Shop } from '#lib/hero/Shop.svelte.ts';
import type { Run } from '#lib/run/Run.ts';

export const examples = [
  { title: 'Find order 42', sql: 'SELECT *\nFROM orders\nWHERE id = 42;' },
  { title: 'Change 42 to 42.0', sql: 'SELECT *\nFROM orders\nWHERE id = 42.0;' },
  { title: 'Return a number', sql: 'SELECT 1;' },
  {
    title: 'Count orders by status',
    sql: 'SELECT status, count(*)\nFROM orders\nGROUP BY status;',
  },
  {
    title: 'Get 33 recent orders',
    sql: sqlFor(33).replace(' WHERE', '\nWHERE').replace(' ORDER', '\nORDER') + ';',
  },
  {
    title: 'Get 34 recent orders',
    sql: sqlFor(34).replace(' WHERE', '\nWHERE').replace(' ORDER', '\nORDER') + ';',
  },
  {
    title: 'Join users and orders',
    sql: "SELECT u.name, sum(o.total)\nFROM users u JOIN orders o ON u.id = o.user_id\nWHERE u.city = 'Tallinn' GROUP BY u.name ORDER BY 2 DESC LIMIT 5;",
  },
];

const normalize = (text: string) =>
  text.trim().replace(/;$/u, '').replace(/\s+/gu, ' ').toLowerCase();

const exampleText = (run: Run) => examples[run.sql === Lookup.decimalSql ? 1 : 0]?.sql ?? run.sql;

export class Workspace {
  readonly lab: Lab;
  readonly shop: Shop;
  sql = $state('');
  executed = $state('');
  attempted = $state('');
  run: Run;
  entry = $state<number>();
  draft = $state<string>();
  statements = $state(1);
  isLookup = $state(true);
  get edited() {
    return this.sql !== this.executed;
  }

  constructor(lab: Lab, initial: Run) {
    this.lab = lab;
    this.run = $state.raw(initial);
    this.sql = exampleText(initial);
    this.executed = this.sql;
    this.shop = new Shop(lab, (outcome) => {
      if (!outcome) return;
      this.entry = undefined;
      this.run = outcome.run;
      this.executed = this.attempted;
      this.statements = outcome.statements;
      this.isLookup =
        !this.shop.mayHaveChanged &&
        !this.run.reply.error &&
        [Lookup.sql, Lookup.decimalSql].some((s) => normalize(s) === normalize(this.executed));
    });
  }

  readonly keepDraft = () => {
    if (this.sql.trim() && !examples.some((item) => item.sql === this.sql)) this.draft = this.sql;
  };

  readonly openStep = (run: Run, at: number) => {
    if (this.shop.task.isRunning) return;

    this.keepDraft();
    this.run = run;
    this.entry = at;
    this.sql = exampleText(run);
    this.executed = this.sql;
    this.statements = 1;
    this.isLookup = true;
  };

  readonly restore = () => {
    if (this.draft === undefined) return;
    this.sql = this.draft;
    this.draft = undefined;
  };

  readonly submit = () => {
    if (this.shop.task.isRunning) return;
    this.attempted = this.sql;

    if (this.lab.engine._tag === 'Failed') this.lab.tryAgain();
    else this.lab.wake();
    this.shop.run(this.sql);
  };

  readonly stop = () => {
    this.lab.stop();
  };
}
