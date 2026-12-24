import * as Atlas from '@wyq/trace/Atlas';
import type * as Fork from '@wyq/trace/Fork';

const housekeeping = [
  /\/storage\/(?:buffer|lmgr|ipc|file|smgr|aio)\//u,
  /\/utils\/(?:mmgr|hash|cache|activity|resowner|sort\/sortsupport)/u,
  /\/backend\/(?:nodes|lib|libpq)\//u,
  /\/executor\/instrument\.c$/u,
  /^src\/include\//u,
];

const maxForks = 14;

const sizeOf = ({ detour }: Fork.Fork): number => Math.max(...detour);

/** The forks worth looking at: the ones with the longest detours, in the order they came up. */
export const mainForks = (
  atlas: Atlas.Atlas,
  forks: ReadonlyArray<Fork.Fork>
): ReadonlyArray<Fork.Fork> => {
  const telling = forks.filter(({ functionIndex }) => {
    const path = Atlas.pathOf(atlas, functionIndex);

    return !housekeeping.some((pattern) => pattern.test(path));
  });

  const longest = new Set(
    telling.toSorted((one, other) => sizeOf(other) - sizeOf(one)).slice(0, maxForks)
  );

  return telling.filter((fork) => longest.has(fork));
};
