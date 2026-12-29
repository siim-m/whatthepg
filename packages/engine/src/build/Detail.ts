import type { Detail } from '../instrument/Instrument.ts';

const notPartOfTheServer = [
  /^src\/backend\/snowball\//u,
  /^src\/include\/snowball\//u,
  /^contrib\//u,
];

const tooRepetitiveToLogValues = [
  /^src\/(?:common|port|timezone|include)\//u,
  /^src\/backend\/(?:lib|nodes|port|regex)\//u,
  /^src\/backend\/utils\/(?:activity|hash|mb|mmgr)\//u,
  /^src\/backend\/storage\/(?:aio|file|ipc|lmgr)\//u,
  /^src\/backend\/access\/transam\/(?:xlog|slru)/u,
  /^src\/backend\/utils\/adt\/(?:numeric|varlena|formatting|datetime|json|xml|geo)/u,
  /(?:gram|scan|scanner)\.c$/u,
];

const loggedAnyway = new Set(['process_integer_literal']);

/** How much to record of a function in the file at `path`, given from the source root. */
export const detailOf = (path: string, functionName: string): Detail => {
  if (!path.startsWith('src/') || notPartOfTheServer.some((pattern) => pattern.test(path)))
    return 'Nothing';

  return tooRepetitiveToLogValues.some((pattern) => pattern.test(path)) &&
    !loggedAnyway.has(functionName)
    ? 'Regions'
    : 'Everything';
};
