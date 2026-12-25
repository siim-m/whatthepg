import type { Detail } from '../instrument/Instrument.ts';

/** Code that a visitor's queries can reach but that isn't part of the server itself. */
const outside = [/^src\/backend\/snowball\//u, /^src\/include\/snowball\//u, /^contrib\//u];

/** Code whose every step repeats too often, or is too generic, to log its values. */
const quiet = [
  /^src\/(?:common|port|timezone|include)\//u,
  /^src\/backend\/(?:lib|nodes|port|regex)\//u,
  /^src\/backend\/utils\/(?:activity|hash|mb|mmgr)\//u,
  /^src\/backend\/storage\/(?:aio|file|ipc|lmgr)\//u,
  /^src\/backend\/access\/transam\/(?:xlog|slru)/u,
  /^src\/backend\/utils\/adt\/(?:numeric|varlena|formatting|datetime|json|xml|geo)/u,
  /\/(?:\w*gram|\w*scanner|scan|jsonpath_scan)\.c$/u,
];

/** Functions in quiet files whose values are worth the room. */
const loud = new Set(['process_integer_literal']);

/** How much to record of a function in the file at `path`, given from the source root. */
export const detailOf = (path: string, functionName: string): Detail => {
  if (!path.startsWith('src/') || outside.some((pattern) => pattern.test(path))) return 'Nothing';

  return quiet.some((pattern) => pattern.test(path)) && !loud.has(functionName)
    ? 'Regions'
    : 'Everything';
};
