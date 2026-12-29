import * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import type * as Fork from '@whatthepg/trace/Fork';
import type { Trace } from '@whatthepg/trace/Trace';

const readingText = [/\/parser\/(?:gram|scan)\.c$/u, /^src\/common\/kwlookup\.c$/u];

const housekeeping = [
  /\/storage\/(?:buffer|lmgr|ipc|file|smgr|aio)\//u,
  /\/utils\/(?:mmgr|hash|cache\/(?!plancache\.c$)|activity|resowner|sort\/sortsupport)/u,
  /\/backend\/(?:nodes|lib|libpq)\//u,
  /\/executor\/instrument\.c$/u,
  /^src\/(?:include|common|port)\//u,
];

// WARNING: this jumps from step to step through a table of addresses, so what its conditions say isn't what sent it anywhere.
const jumpingFunctions = new Set(['ExecInterpExpr']);

const maxCandidates = 28;

/** What it adds to the weight of a fork that the runs compared other numbers there. */
export const tellingBonus = 12;

interface Compared {
  readonly site: number;
  readonly numbers: string;
}

const isBySite =
  (site: number) =>
  (compared: Compared): boolean =>
    compared.site === site;

const comparedBefore = (
  atlas: Atlas.Atlas,
  trace: Trace,
  frame: number,
  event: number,
  isWanted: (compared: Compared) => boolean,
  farthest: number
): Compared | undefined => {
  const start = trace.frames.start[frame] ?? 0;

  for (let at = event - 1, seen = 0; at > start && seen < farthest; at -= 1) {
    if (trace.frameOf[at] !== frame) continue;

    seen += 1;

    const site = trace.words[trace.offsets[at] ?? 0] ?? 0;

    if (atlas.roleOfSite[site] !== Atlas.roles.Comparison) continue;

    const numbers = ([0, 1] as const)
      .map((side) => Explain.valueAt(atlas, trace, at, side)?.value)
      .join();

    if (isWanted({ site, numbers })) return { site, numbers };
  }

  return undefined;
};

const hasComparedOthers = (
  atlas: Atlas.Atlas,
  runs: readonly [a: Trace, b: Trace],
  { frames, events, detour }: Fork.Fork
): boolean => {
  // WARNING: only the run that turned off is sure to have just compared; the other can have gone on since.
  const [turned, other] = detour[0] > 0 ? ([0, 1] as const) : ([1, 0] as const);

  const find = (side: 0 | 1, isWanted: (compared: Compared) => boolean, farthest: number) =>
    comparedBefore(atlas, runs[side], frames[side] ?? 0, events[side], isWanted, farthest);

  const just = find(turned, () => true, 1);

  if (just === undefined) return false;

  const same = find(other, isBySite(just.site), Number.POSITIVE_INFINITY);

  return same !== undefined && same.numbers !== just.numbers;
};

const weigh = (
  atlas: Atlas.Atlas,
  runs: readonly [a: Trace, b: Trace],
  fork: Fork.Fork
): number => {
  const size = Math.log2(1 + Math.max(...fork.detour, ...(fork.rounds ?? [])));

  const tells =
    fork.kind === 'Later' || (fork.kind === 'Turn' && hasComparedOthers(atlas, runs, fork));

  return size + (tells ? tellingBonus : 0);
};

/** Where runs part that the reader isn't shown, because it says nothing about the query. */
export type Aside = 'Text' | 'Expression' | 'Housekeeping';

export const asideOf = (atlas: Atlas.Atlas, functionIndex: number): Aside | undefined => {
  const path = Atlas.pathOf(atlas, functionIndex);

  if (jumpingFunctions.has(Atlas.nameOf(atlas, functionIndex))) return 'Expression';

  if (readingText.some((pattern) => pattern.test(path))) return 'Text';

  return housekeeping.some((pattern) => pattern.test(path)) ? 'Housekeeping' : undefined;
};

export interface MainFork {
  /** The most telling of the forks at one place in the code. */
  readonly fork: Fork.Fork;
  /** How often the runs parted there. */
  readonly times: number;
  readonly weight: number;
}

/** The forks that may be worth looking at, one for each place in the code, the most telling first. */
export const mainForks = (
  atlas: Atlas.Atlas,
  runs: readonly [a: Trace, b: Trace],
  forks: ReadonlyArray<Fork.Fork>
): ReadonlyArray<MainFork> => {
  const places = new Map<string, MainFork>();

  for (const fork of forks) {
    if (asideOf(atlas, fork.functionIndex) !== undefined) continue;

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
    .slice(0, maxCandidates);
};
