/** A part of Postgres that gets its own area on the map, in the order a query meets them. */
export interface Territory {
  readonly name: string;
  readonly holds: (path: string) => boolean;
}

const under =
  (...folders: ReadonlyArray<string>) =>
  (path: string): boolean =>
    folders.some((folder) => path.startsWith(`src/backend/${folder}`));

export const territories: ReadonlyArray<Territory> = [
  { name: 'Entry', holds: under('tcop/', 'libpq/', 'main/') },
  { name: 'Parser', holds: under('parser/', 'rewrite/') },
  { name: 'Planner', holds: under('optimizer/', 'partitioning/', 'statistics/') },
  { name: 'Executor', holds: under('executor/', 'jit/') },
  {
    name: 'Tables',
    holds: under(
      'access/heap/',
      'access/nbtree/',
      'access/table/',
      'access/index/',
      'access/common/',
      'access/sequence/',
      'access/tablesample/'
    ),
  },
  { name: 'Storage', holds: under('storage/') },
  { name: 'WAL', holds: under('access/transam/', 'access/rmgrdesc/') },
  {
    name: 'Utilities',
    holds: (path) => under('utils/')(path) && !under('utils/adt/')(path),
  },
  { name: 'Catalog', holds: under('catalog/') },
  { name: 'Types and functions', holds: under('utils/adt/', 'tsearch/', 'regex/') },
  {
    name: 'Nodes and headers',
    holds: (path) => under('nodes/', 'lib/')(path) || path.startsWith('src/include/'),
  },
  { name: 'Commands', holds: under('commands/', 'foreign/') },
  { name: 'Other indexes', holds: under('access/') },
  { name: 'Server and replication', holds: under('') },
  {
    name: 'Shared code',
    holds: (path) => /^src\/(?:common|port|timezone)\//u.test(path),
  },
  { name: 'PL/pgSQL', holds: () => true },
];
