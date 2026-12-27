import type * as Atlas from '@whatthepg/trace/Atlas';
import type * as Coverage from '@whatthepg/trace/Coverage';
import type * as Trace from '@whatthepg/trace/Trace';
import * as Format from '#lib/figures/Format.ts';

/** Finds functions by their place in the source. */
export interface Functions {
  /** The functions that a line is in. A line of a header can be in many, one for each name its macros give it. */
  readonly at: (file: number, line: number) => ReadonlyArray<number>;
  /** The function itself and its copies: a header's function is compiled into every file that calls it. */
  readonly copiesOf: (functionIndex: number) => ReadonlyArray<number>;
}

const known = new WeakMap<Atlas.Atlas, Functions>();

const make = ({ index }: Atlas.Atlas): Functions => {
  const copies = new Map<string, Array<number>>();
  const originals = new Map<number, Array<number>>();

  const keyOf = (functionIndex: number): string =>
    `${index.fileOf[functionIndex]}:${index.lines[functionIndex]}:${index.names[functionIndex]}`;

  for (const functionIndex of index.names.keys()) {
    const key = keyOf(functionIndex);
    const same = copies.get(key);

    if (same !== undefined) {
      same.push(functionIndex);
      continue;
    }

    copies.set(key, [functionIndex]);
    const file = index.fileOf[functionIndex] ?? 0;
    const neighbours = originals.get(file);

    if (neighbours === undefined) originals.set(file, [functionIndex]);
    else neighbours.push(functionIndex);
  }

  return {
    at: (file, line) =>
      (originals.get(file) ?? []).filter(
        (functionIndex) =>
          (index.lines[functionIndex] ?? 0) <= line && (index.ends[functionIndex] ?? 0) >= line
      ),
    copiesOf: (functionIndex) => copies.get(keyOf(functionIndex)) ?? [functionIndex],
  };
};

export const of = (atlas: Atlas.Atlas): Functions => {
  const functions = known.get(atlas) ?? make(atlas);

  known.set(atlas, functions);

  return functions;
};

/** How often each region of a function ran, in all its copies together. */
export const hitsOf = (
  atlas: Atlas.Atlas,
  { counts }: Trace.Trace,
  functionIndex: number
): Coverage.RegionHits => {
  const bases = of(atlas)
    .copiesOf(functionIndex)
    .map((copy) => atlas.baseOfFunction[copy] ?? 0);

  return (region) => bases.reduce((total, base) => total + (counts[base + region] ?? 0), 0);
};

/** How often a run called a function, in all its copies together. */
export const callsOf = (atlas: Atlas.Atlas, trace: Trace.Trace, functionIndex: number): number =>
  hitsOf(atlas, trace, functionIndex)(0);

/** Such as `3 times`, or for two runs `2 and 30 times`. */
export const timesOf = ([a = 0, b]: ReadonlyArray<number>): string =>
  b === undefined
    ? Format.plural(a, 'time', 'times')
    : `${Format.count(a)} and ${Format.plural(b, 'time', 'times')}`;

/** A function that ran, and how often each run called it. */
export interface Called {
  readonly functionIndex: number;
  readonly calls: ReadonlyArray<number>;
}

/** Every function that the runs called, in the order in which they first got to them. */
export const calledBy = (
  atlas: Atlas.Atlas,
  traces: ReadonlyArray<Trace.Trace>
): ReadonlyArray<Called> => {
  const found = new Set<number>();

  for (const { frames, counts } of traces) {
    for (const functionIndex of frames.functionIndex.subarray(0, frames.count)) {
      found.add(functionIndex);
    }

    // WARNING: the log leaves calls out when it runs out of room, but they are always counted.
    for (const [functionIndex, base] of atlas.baseOfFunction.entries()) {
      if ((counts[base] ?? 0) > 0) found.add(functionIndex);
    }
  }

  const originals = new Set(
    Array.from(found, (functionIndex) => of(atlas).copiesOf(functionIndex)[0] ?? functionIndex)
  );

  return Array.from(originals, (functionIndex) => ({
    functionIndex,
    calls: traces.map((trace) => callsOf(atlas, trace, functionIndex)),
  }));
};
