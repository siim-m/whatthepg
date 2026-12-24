import * as Atlas from './Atlas.ts';
import type { Trace } from './Trace.ts';

/** A place where two runs, so far in step, went different ways inside the same call. */
export interface Fork {
  readonly functionIndex: number;
  /** The call it happened in, in each run. */
  readonly frames: readonly [left: number, right: number];
  /** The first event that differs, in each run. */
  readonly events: readonly [left: number, right: number];
  /** The regions each run went into next; undefined when it left the function instead. */
  readonly next: readonly [left: number | undefined, right: number | undefined];
  /** Events of each run that the other has no counterpart for, up to where they meet again. */
  readonly detour: readonly [left: number, right: number];
}

export interface Comparison {
  /** In the order the left run met them. */
  readonly forks: ReadonlyArray<Fork>;
  /** For each frame, whether the other run made the same call. */
  readonly shared: readonly [left: Uint8Array, right: Uint8Array];
}

interface Step {
  readonly token: number;
  readonly event: number;
  readonly frame: number;
}

const maxEditDistance = 400;

const maxSteps = 6000;

const linkChildren = (trace: Trace) => {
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

const alignWithMyersDiff = (
  left: ReadonlyArray<Step>,
  right: ReadonlyArray<Step>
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

/** Walks two runs side by side and reports every place where they part. */
export const compare = (atlas: Atlas.Atlas, left: Trace, right: Trace): Comparison => {
  const leftTree = linkChildren(left);
  const rightTree = linkChildren(right);

  const shared: readonly [Uint8Array, Uint8Array] = [
    new Uint8Array(left.frames.count),
    new Uint8Array(right.frames.count),
  ];

  const forks: Array<Fork> = [];

  const stepsOf = (trace: Trace, tree: typeof leftTree, frame: number): ReadonlyArray<Step> => {
    const steps: Array<Step> = [];
    let child = tree.first[frame] ?? -1;
    let at = (trace.frames.start[frame] ?? 0) + 1;
    const end = trace.frames.end[frame] ?? 0;

    while (at < end && steps.length < maxSteps) {
      if (child !== -1 && at === trace.frames.start[child]) {
        steps.push({
          token: -1 - functionKey(trace.frames.functionIndex[child] ?? 0),
          event: at,
          frame: child,
        });
        at = (trace.frames.end[child] ?? at) + 1;
        child = tree.next[child] ?? -1;
        continue;
      }

      const site = trace.words[trace.offsets[at] ?? 0] ?? 0;

      if (site >= atlas.index.firstSite && atlas.roleOfSite[site] === Atlas.roles.Region) {
        steps.push({ token: site, event: at, frame: -1 });
      }

      at += 1;
    }

    return steps;
  };

  const functionKey = (functionIndex: number): number => {
    const key = `${atlas.index.fileOf[functionIndex]}:${atlas.index.lines[functionIndex]}`;
    let known = keys.get(key);

    if (known === undefined) {
      known = keys.size;
      keys.set(key, known);
    }

    return known;
  };

  const compareFrames = (leftFrame: number, rightFrame: number): void => {
    shared[0][leftFrame] = 1;
    shared[1][rightFrame] = 1;

    const leftSteps = stepsOf(left, leftTree, leftFrame);
    const rightSteps = stepsOf(right, rightTree, rightFrame);

    const pairs = [
      ...alignWithMyersDiff(leftSteps, rightSteps),
      [leftSteps.length, rightSteps.length] as const,
    ];

    let previousLeft = 0;
    let previousRight = 0;

    for (const [leftAt, rightAt] of pairs) {
      if (leftAt > previousLeft || rightAt > previousRight) {
        const leftNext = leftSteps[previousLeft];
        const rightNext = rightSteps[previousRight];
        const leftEnd = left.frames.end[leftFrame] ?? 0;
        const rightEnd = right.frames.end[rightFrame] ?? 0;
        const leftFrom = leftNext?.event ?? leftEnd;
        const rightFrom = rightNext?.event ?? rightEnd;

        forks.push({
          functionIndex: left.frames.functionIndex[leftFrame] ?? 0,
          frames: [leftFrame, rightFrame],
          events: [leftFrom, rightFrom],
          next: [
            leftAt > previousLeft ? leftNext?.token : undefined,
            rightAt > previousRight ? rightNext?.token : undefined,
          ],
          detour: [
            leftAt > previousLeft ? (leftSteps[leftAt]?.event ?? leftEnd) - leftFrom : 0,
            rightAt > previousRight ? (rightSteps[rightAt]?.event ?? rightEnd) - rightFrom : 0,
          ],
        });
      }

      const leftStep = leftSteps[leftAt];
      const rightStep = rightSteps[rightAt];

      if (leftStep !== undefined && rightStep !== undefined && leftStep.frame !== -1) {
        compareFrames(leftStep.frame, rightStep.frame);
      }

      previousLeft = leftAt + 1;
      previousRight = rightAt + 1;
    }
  };

  const keys = new Map<string, number>();

  const leftRoots = leftTree.roots.map((frame): Step => ({
    token: -1 - functionKey(left.frames.functionIndex[frame] ?? 0),
    event: left.frames.start[frame] ?? 0,
    frame,
  }));

  const rightRoots = rightTree.roots.map((frame): Step => ({
    token: -1 - functionKey(right.frames.functionIndex[frame] ?? 0),
    event: right.frames.start[frame] ?? 0,
    frame,
  }));

  for (const [leftAt, rightAt] of alignWithMyersDiff(leftRoots, rightRoots)) {
    compareFrames(leftRoots[leftAt]?.frame ?? 0, rightRoots[rightAt]?.frame ?? 0);
  }

  return {
    forks: forks.sort((one, other) => one.events[0] - other.events[0]),
    shared,
  };
};
