import * as Atlas from '@wyq/trace/Atlas';
import * as Explain from '@wyq/trace/Explain';
import type * as Fork from '@wyq/trace/Fork';
import type { Trace } from '@wyq/trace/Trace';

const housekeeping = [
  /\/storage\/(?:buffer|lmgr|ipc|file|smgr|aio)\//u,
  /\/utils\/(?:mmgr|hash|cache|activity|resowner|sort\/sortsupport)/u,
  /\/backend\/(?:nodes|lib|libpq)\//u,
  /\/executor\/instrument\.c$/u,
  /\/parser\/(?:gram|scan)\.c$/u,
  /^src\/(?:include|common|port)\//u,
];

const maxForks = 14;

const tellingBonus = 12;

const loopPenalty = 8;

const comparedBefore = (
  atlas: Atlas.Atlas,
  trace: Trace,
  frame: number,
  event: number
): { readonly site: number; readonly numbers: string; readonly times: number } | undefined => {
  const siteOf = (at: number): number => trace.words[trace.offsets[at] ?? 0] ?? 0;
  const start = trace.frames.start[frame] ?? 0;
  let last = event - 1;

  while (last > start && trace.frameOf[last] !== frame) last -= 1;

  const site = siteOf(last);

  if (atlas.roleOfSite[site] !== Atlas.roles.Comparison) return undefined;

  let times = 0;

  for (let at = start; at <= last; at += 1) {
    if (trace.frameOf[at] === frame && siteOf(at) === site) times += 1;
  }

  const numbers = ([0, 1] as const)
    .map((side) => Explain.valueAt(atlas, trace, last, side)?.value)
    .join();

  return { site, numbers, times };
};

const weigh = (
  atlas: Atlas.Atlas,
  runs: readonly [a: Trace, b: Trace],
  { frames, events, detour, rounds }: Fork.Fork
): number => {
  const size = Math.log2(1 + Math.max(...detour, ...(rounds ?? [])));
  const [frameOfA, frameOfB] = frames;

  if (frameOfA === undefined || frameOfB === undefined) return size + tellingBonus;

  if (rounds !== undefined) return size;

  const a = comparedBefore(atlas, runs[0], frameOfA, events[0]);
  const b = comparedBefore(atlas, runs[1], frameOfB, events[1]);

  if (a === undefined || b === undefined || a.site !== b.site || a.numbers === b.numbers) {
    return size;
  }

  return size + tellingBonus - (a.times > 1 ? loopPenalty : 0);
};

export interface MainFork {
  /** The most telling of the forks at one place in the code. */
  readonly fork: Fork.Fork;
  /** How often the runs parted there. */
  readonly times: number;
  readonly weight: number;
}

/** The forks worth looking at, one for each place in the code, in the order they came up. */
export const mainForks = (
  atlas: Atlas.Atlas,
  runs: readonly [a: Trace, b: Trace],
  forks: ReadonlyArray<Fork.Fork>
): ReadonlyArray<MainFork> => {
  const places = new Map<string, MainFork>();

  for (const fork of forks) {
    const path = Atlas.pathOf(atlas, fork.functionIndex);

    if (housekeeping.some((pattern) => pattern.test(path))) continue;

    const place = [fork.functionIndex, ...fork.next].join();
    const known = places.get(place);
    const weight = weigh(atlas, runs, fork);

    if (known === undefined) places.set(place, { fork, times: 1, weight });
    else {
      places.set(place, {
        fork: weight > known.weight ? fork : known.fork,
        times: known.times + 1,
        weight: Math.max(weight, known.weight),
      });
    }
  }

  return [...places.values()]
    .toSorted((one, other) => other.weight - one.weight)
    .slice(0, maxForks)
    .toSorted((one, other) => one.fork.events[0] - other.fork.events[0]);
};
