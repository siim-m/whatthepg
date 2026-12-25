import * as Atlas from './Atlas.ts';
import type * as Trace from './Trace.ts';

/** A place where two runs, so far in step, went different ways inside the same call. */
export interface Fork {
  /** Different code, a loop with another number of rounds, or code that only one ever reached, in a repeat. */
  readonly kind: 'Turn' | 'Rounds' | 'Later';
  readonly functionIndex: number;
  /** The call it happened in, in each run. */
  readonly frames: readonly [left: number | undefined, right: number | undefined];
  /** The first event that differs, in each run. */
  readonly events: readonly [left: number, right: number];
  /** The region, or the call as a negative number, that each took next, if the other didn't; or the loop. */
  readonly next: readonly [left: number | undefined, right: number | undefined];
  /** Events of each run that the other has no counterpart for, up to where they meet again. */
  readonly detour: readonly [left: number, right: number];
  /** How often each run went round, for `Rounds`. */
  readonly rounds: readonly [left: number, right: number] | undefined;
}

export interface Comparison {
  /** In the order the left run met them. */
  readonly forks: ReadonlyArray<Fork>;
  /** Whether both logs held all that there was to compare. */
  readonly isWhole: boolean;
}

interface Step {
  readonly token: number;
  readonly event: number;
  readonly frame: number;
}

const maxEditDistance = 400;

const maxSteps = 6000;

const linkChildren = (trace: Trace.Trace) => {
  const { count, parent } = trace.frames;
  const first = new Int32Array(count).fill(-1);
  const last = new Int32Array(count).fill(-1);
  const next = new Int32Array(count).fill(-1);
  const roots: Array<number> = [];

  for (let frame = 0; frame < count; frame += 1) {
    const caller = parent[frame] ?? -1;

    if (caller === -1) {
      roots.push(frame);
      continue;
    }

    const previous = last[caller] ?? -1;

    if (previous === -1) first[caller] = frame;
    else next[previous] = frame;

    last[caller] = frame;
  }

  return { first, next, roots };
};

// WARNING: matching ends first would misalign loops when one side breaks off early.
const alignWithMyersDiff = (
  left: ReadonlyArray<Step>,
  right: ReadonlyArray<Step>,
  haveEnds = true
): ReadonlyArray<readonly [number, number]> => {
  const pairs: Array<readonly [number, number]> = [];
  let start = 0;
  let leftEnd = left.length;
  let rightEnd = right.length;

  while (start < leftEnd && start < rightEnd && left[start]?.token === right[start]?.token) {
    pairs.push([start, start]);
    start += 1;
  }

  const suffix: Array<readonly [number, number]> = [];

  while (
    haveEnds &&
    leftEnd > start &&
    rightEnd > start &&
    left[leftEnd - 1]?.token === right[rightEnd - 1]?.token
  ) {
    leftEnd -= 1;
    rightEnd -= 1;
    suffix.push([leftEnd, rightEnd]);
  }

  const width = leftEnd - start;
  const height = rightEnd - start;
  const limit = Math.min(width + height, maxEditDistance);
  const reach = new Int32Array(2 * limit + 3);
  const history: Array<Int32Array> = [];
  let found = -1;

  if (width > 0 && height > 0) {
    for (let distance = 0; distance <= limit && found === -1; distance += 1) {
      history.push(reach.slice());

      for (let diagonal = -distance; diagonal <= distance; diagonal += 2) {
        const at = diagonal + limit + 1;
        const down = reach[at + 1] ?? 0;
        const across = reach[at - 1] ?? 0;

        let x =
          diagonal === -distance || (diagonal !== distance && across < down) ? down : across + 1;

        let y = x - diagonal;

        while (x < width && y < height && left[start + x]?.token === right[start + y]?.token) {
          x += 1;
          y += 1;
        }

        reach[at] = x;

        if (x >= width && y >= height) {
          found = distance;
          break;
        }
      }
    }
  }

  const middle: Array<readonly [number, number]> = [];

  if (found !== -1) {
    let x = width;
    let y = height;

    for (let distance = found; distance >= 0; distance -= 1) {
      const before = history[distance] ?? reach;
      const diagonal = x - y;
      const at = diagonal + limit + 1;
      const down = before[at + 1] ?? 0;
      const across = before[at - 1] ?? 0;
      const fromAbove = diagonal === -distance || (diagonal !== distance && across < down);
      const startX = distance === 0 ? 0 : fromAbove ? down : across + 1;

      while (x > startX && y > 0) {
        x -= 1;
        y -= 1;
        middle.push([start + x, start + y]);
      }

      if (distance > 0) {
        if (fromAbove) y -= 1;
        else x -= 1;
      }
    }

    middle.reverse();
  }

  return [...pairs, ...middle, ...suffix.reverse()];
};

interface Steps {
  readonly steps: ReadonlyArray<Step>;
  readonly missesSome: boolean;
}

/** Walks two runs side by side and reports every place where they part. */
export const compare = (atlas: Atlas.Atlas, left: Trace.Trace, right: Trace.Trace): Comparison => {
  const traces = [left, right] as const;
  const trees = [linkChildren(left), linkChildren(right)] as const;
  const keys = new Map<string, number>();
  const forks: Array<Fork> = [];
  const noted = [new Set<number>(), new Set<number>()] as const;
  let isWhole = traces.every(({ completeUntil, eventCount }) => completeUntil === eventCount);

  // WARNING: a header's function has a copy in every file that uses it.
  const functionKey = (functionIndex: number): number => {
    const key = `${atlas.index.fileOf[functionIndex]}:${atlas.index.lines[functionIndex]}`;
    const known = keys.get(key) ?? keys.size;

    keys.set(key, known);

    return known;
  };

  const callOf = (trace: Trace.Trace, frame: number): Step => ({
    token: -1 - functionKey(trace.frames.functionIndex[frame] ?? 0),
    event: trace.frames.start[frame] ?? 0,
    frame,
  });

  const siteAt = (trace: Trace.Trace, event: number): number =>
    trace.words[trace.offsets[event] ?? 0] ?? 0;

  const noteCodeOnlyOneReached = (side: 0 | 1, resumed: number, otherEvent: number): void => {
    const [trace, other] = side === 0 ? [left, right] : [right, left];
    const end = trace.frames.end[resumed] ?? 0;

    for (let at = trace.frames.start[resumed] ?? 0; at < end; at += 1) {
      const site = siteAt(trace, at);
      const functionIndex = atlas.functionOfSite[site] ?? 0;

      const isNew =
        site >= atlas.index.firstSite &&
        atlas.roleOfSite[site] === Atlas.roles.Region &&
        (other.counts[site] ?? 0) === 0 &&
        (other.counts[atlas.baseOfFunction[functionIndex] ?? 0] ?? 0) > 0;

      if (!isNew || noted[side].has(functionIndex)) continue;

      noted[side].add(functionIndex);

      const frame = trace.frameOf[at] ?? resumed;
      const detour = (trace.frames.end[frame] ?? at) - at;

      forks.push({
        kind: 'Later',
        functionIndex,
        frames: side === 0 ? [frame, undefined] : [undefined, frame],
        events: side === 0 ? [at, otherEvent] : [otherEvent, at],
        next: side === 0 ? [site, undefined] : [undefined, site],
        detour: side === 0 ? [detour, 0] : [0, detour],
        rounds: undefined,
      });
    }
  };

  const stepsOf = (side: 0 | 1, frame: number, otherEnd: number): Steps => {
    const trace = traces[side];
    const { first, next } = trees[side];
    const steps: Array<Step> = [];
    const end = trace.frames.end[frame] ?? 0;
    const until = Math.min(trace.completeUntil, trace.gaps.get(frame) ?? trace.completeUntil);
    let child = first[frame] ?? -1;
    let at = (trace.frames.start[frame] ?? 0) + 1;

    while (at < end && steps.length < maxSteps) {
      if (at >= until) return { steps, missesSome: true };

      if (child !== -1 && at === trace.frames.start[child]) {
        if (trace.frames.isPartial[child] === 1) noteCodeOnlyOneReached(side, child, otherEnd);
        else steps.push(callOf(trace, child));

        at = (trace.frames.end[child] ?? at) + 1;
        child = next[child] ?? -1;
        continue;
      }

      const site = siteAt(trace, at);

      if (site >= atlas.index.firstSite && atlas.roleOfSite[site] === Atlas.roles.Region) {
        steps.push({ token: site, event: at, frame: -1 });
      }

      at += 1;
    }

    return { steps, missesSome: at < end };
  };

  const compareRounds = (
    functionIndex: number,
    leftFrame: number,
    rightFrame: number,
    stepsOfBoth: readonly [left: ReadonlyArray<Step>, right: ReadonlyArray<Step>]
  ): void => {
    const [one, other] = [left.repeats.get(leftFrame), right.repeats.get(rightFrame)];

    const loop = [...new Set([...(one?.keys() ?? []), ...(other?.keys() ?? [])])]
      .filter((site) => atlas.roleOfSite[site] === Atlas.roles.Region)
      .toSorted((site, otherSite) => site - otherSite)
      .map((site) => {
        const roundsIn = (steps: ReadonlyArray<Step>): number =>
          steps.filter(({ token }) => token === site).length;

        const [inLeft, inRight] = [roundsIn(stepsOfBoth[0]), roundsIn(stepsOfBoth[1])];

        return {
          site,
          // WARNING: where the logs themselves differ, that is a turn already.
          isSameInLogs: inLeft === inRight,
          rounds: [one?.get(site) ?? inLeft, other?.get(site) ?? inRight] as const,
        };
      })
      .find(({ isSameInLogs, rounds }) => isSameInLogs && rounds[0] !== rounds[1]);

    if (loop === undefined) return;

    const { site, rounds } = loop;

    forks.push({
      kind: 'Rounds',
      functionIndex,
      frames: [leftFrame, rightFrame],
      events: [left.frames.end[leftFrame] ?? 0, right.frames.end[rightFrame] ?? 0],
      next: [site, site],
      detour: [0, 0],
      rounds,
    });
  };

  const isBrokenOff = (trace: Trace.Trace, frame: number): boolean => {
    const last = siteAt(trace, trace.frames.end[frame] ?? 0);

    return (
      atlas.roleOfSite[last] !== Atlas.roles.Exit ||
      atlas.functionOfSite[last] !== trace.frames.functionIndex[frame]
    );
  };

  const isThrown = (
    trace: Trace.Trace,
    frame: number,
    steps: ReadonlyArray<Step>,
    next: number
  ): boolean => {
    const last = steps[next - 1];

    return (
      (steps[next] === undefined && isBrokenOff(trace, frame)) ||
      (last !== undefined && last.frame !== -1 && isBrokenOff(trace, last.frame))
    );
  };

  const compareFrames = (leftFrame: number, rightFrame: number): void => {
    const functionIndex = left.frames.functionIndex[leftFrame] ?? 0;

    const [leftEnd, rightEnd] = [
      left.frames.end[leftFrame] ?? 0,
      right.frames.end[rightFrame] ?? 0,
    ];

    const one = stepsOf(0, leftFrame, rightEnd);
    const other = stepsOf(1, rightFrame, leftEnd);
    const isCut = one.missesSome || other.missesSome;

    if (isCut) isWhole = false;

    const pairs = [
      ...alignWithMyersDiff(one.steps, other.steps, !isCut),
      [one.steps.length, other.steps.length] as const,
    ];

    let previousLeft = 0;
    let previousRight = 0;

    for (const [leftAt, rightAt] of pairs) {
      const [leftNext, rightNext] = [one.steps[previousLeft], other.steps[previousRight]];

      const isUnknown =
        (leftNext === undefined && one.missesSome) || (rightNext === undefined && other.missesSome);

      const isError =
        isThrown(left, leftFrame, one.steps, previousLeft) ||
        isThrown(right, rightFrame, other.steps, previousRight);

      if (!isUnknown && !isError && (leftAt > previousLeft || rightAt > previousRight)) {
        const leftFrom = leftNext?.event ?? leftEnd;
        const rightFrom = rightNext?.event ?? rightEnd;

        forks.push({
          kind: 'Turn',
          functionIndex,
          frames: [leftFrame, rightFrame],
          events: [leftFrom, rightFrom],
          next: [
            leftAt > previousLeft ? leftNext?.token : undefined,
            rightAt > previousRight ? rightNext?.token : undefined,
          ],
          detour: [
            leftAt > previousLeft ? (one.steps[leftAt]?.event ?? leftEnd) - leftFrom : 0,
            rightAt > previousRight ? (other.steps[rightAt]?.event ?? rightEnd) - rightFrom : 0,
          ],
          rounds: undefined,
        });
      }

      const [leftStep, rightStep] = [one.steps[leftAt], other.steps[rightAt]];

      if (leftStep !== undefined && rightStep !== undefined && leftStep.frame !== -1) {
        compareFrames(leftStep.frame, rightStep.frame);
      }

      previousLeft = leftAt + 1;
      previousRight = rightAt + 1;
    }

    if (leftEnd < left.completeUntil && rightEnd < right.completeUntil)
      compareRounds(functionIndex, leftFrame, rightFrame, [one.steps, other.steps]);
  };

  const [leftRoots, rightRoots] = [
    trees[0].roots.map((frame) => callOf(left, frame)),
    trees[1].roots.map((frame) => callOf(right, frame)),
  ];

  for (const [leftAt, rightAt] of alignWithMyersDiff(leftRoots, rightRoots)) {
    compareFrames(leftRoots[leftAt]?.frame ?? 0, rightRoots[rightAt]?.frame ?? 0);
  }

  return {
    forks: forks.toSorted((one, other) => one.events[0] - other.events[0]),
    isWhole,
  };
};
