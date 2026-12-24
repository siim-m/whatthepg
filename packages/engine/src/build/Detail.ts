import type { Detail } from '../instrument/Instrument.ts';

/** Code that Postgres carries but that says nothing about how it runs a query. */
const silent = [
  /^src\/backend\/snowball\//u,
  /^src\/backend\/utils\/mb\//u,
  /^src\/backend\/regex\//u,
  /^src\/common\//u,
  /^src\/port\//u,
  /^src\/timezone\//u,
  /^src\/backend\/port\//u,
  /^src\/include\/(?:common|port|mb|snowball|regex)\//u,
  /^src\/include\/lib\/(?:stringinfo|radixtree)\.h$/u,
  /^contrib\//u,
];

/** Code whose every step repeats too often, or is too generic, to log its values. */
const quiet = [
  /^src\/backend\/utils\/mmgr\//u,
  /^src\/backend\/utils\/hash\//u,
  /^src\/backend\/utils\/activity\//u,
  /^src\/backend\/nodes\//u,
  /^src\/backend\/lib\//u,
  /^src\/backend\/parser\/(?:gram|scan)\.c$/u,
  /^src\/backend\/storage\/(?:lmgr|ipc|file|aio)\//u,
  /^src\/backend\/access\/transam\/(?:xlog|slru)/u,
  /^src\/backend\/utils\/adt\/(?:numeric|varlena|formatting|datetime|json|xml|geo)/u,
  /^src\/include\//u,
];

/** How much to record of a function in the file at `path`, given from the source root. */
export const detailOf = (path: string): Detail => {
  if (!path.startsWith('src/') || silent.some((pattern) => pattern.test(path))) return 'Nothing';

  return quiet.some((pattern) => pattern.test(path)) ? 'Regions' : 'Everything';
};
