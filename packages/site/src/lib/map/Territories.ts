/** A part of Postgres that gets its own area on the map. */
export interface Territory {
  readonly name: string;
  readonly holds: (path: string) => boolean;
}

const under =
  (...folders: ReadonlyArray<string>) =>
  (path: string): boolean =>
    folders.some((folder) => path.startsWith(`src/backend/${folder}`));

const isIndexTypeOfItsOwn = under(
  'access/brin/',
  'access/gin/',
  'access/gist/',
  'access/hash/',
  'access/spgist/'
);

const isTransactionLog = under('access/transam/', 'access/rmgrdesc/');

/** In this order narrow areas stand beside wide ones, which leaves room for their names. */
export const territories: ReadonlyArray<Territory> = [
  {
    name: 'Server',
    holds: under('tcop/', 'libpq/', 'main/', 'postmaster/', 'bootstrap/', 'archive/', 'port/'),
  },
  { name: 'Parser', holds: under('parser/', 'rewrite/') },
  { name: 'Planner', holds: under('optimizer/', 'partitioning/', 'statistics/') },
  { name: 'Executor', holds: under('executor/', 'jit/') },
  {
    name: 'Tables and B-trees',
    holds: (path) =>
      under('access/')(path) && !isIndexTypeOfItsOwn(path) && !isTransactionLog(path),
  },
  { name: 'Storage', holds: under('storage/') },
  { name: 'Transactions and WAL', holds: isTransactionLog },
  {
    name: 'Utilities',
    holds: (path) => under('utils/')(path) && !under('utils/adt/')(path),
  },
  { name: 'Other index types', holds: isIndexTypeOfItsOwn },
  { name: 'Types and functions', holds: under('utils/adt/', 'tsearch/', 'regex/') },
  {
    name: 'Nodes and headers',
    holds: (path) => under('nodes/', 'lib/')(path) || path.startsWith('src/include/'),
  },
  { name: 'Commands', holds: under('commands/', 'foreign/') },
  {
    name: 'Shared code',
    holds: (path) => /^src\/(?:common|port|timezone)\//u.test(path),
  },
  { name: 'Catalog', holds: under('catalog/') },
  { name: 'Replication', holds: under('replication/', 'backup/') },
  { name: 'PL/pgSQL', holds: (path) => path.startsWith('src/pl/') },
];
