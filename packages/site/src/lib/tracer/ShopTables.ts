/** A table of the demo database, for the reader to look things up in. */
export interface Table {
  readonly name: string;
  readonly rows: number;
  readonly columns: ReadonlyArray<{
    readonly name: string;
    readonly type: string;
    /** Whether it has an index of its own. */
    readonly index?: 'primary key' | 'index';
  }>;
}

/** SYNC: packages/engine/sql/seed.sql creates these; Presets.test.ts compares them with the database. */
export const tables: ReadonlyArray<Table> = [
  {
    name: 'users',
    rows: 10_000,
    columns: [
      { name: 'id', type: 'integer', index: 'primary key' },
      { name: 'name', type: 'text' },
      { name: 'email', type: 'text' },
      { name: 'country', type: 'text' },
      { name: 'city', type: 'text' },
      { name: 'joined_at', type: 'timestamptz' },
    ],
  },
  {
    name: 'orders',
    rows: 100_000,
    columns: [
      { name: 'id', type: 'integer', index: 'primary key' },
      { name: 'user_id', type: 'integer', index: 'index' },
      { name: 'status', type: 'text', index: 'index' },
      { name: 'total', type: 'numeric(10,2)' },
      { name: 'placed_at', type: 'timestamptz', index: 'index' },
    ],
  },
];
