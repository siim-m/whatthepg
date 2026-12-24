import * as Atlas from './Atlas.ts';

/** SYNC: packages/engine/c/trace.h reserves these event numbers. */
const event = {
  skipped: 1,
  probe: 2,
  unwound: 3,
  resumed: 4,
  repeated: 5,
  cut: 6,
  gap: 7,
} as const;

/** One function call that the log holds, stored as columns to keep millions of them cheap. */
export interface Frames {
  readonly count: number;
  readonly functionIndex: Uint32Array;
  /** The calling frame, or -1 for a call the driver made. */
  readonly parent: Int32Array;
  readonly depth: Uint16Array;
  /** Event numbers of the call and of its return. */
  readonly start: Uint32Array;
  readonly end: Uint32Array;
  /** 1 when the log only picks the call up part way through. */
  readonly isPartial: Uint8Array;
}

export interface RawProbe {
  readonly kind: number;
  /** The event number it came at. */
  readonly at: number;
  readonly frame: number;
  readonly words: Uint32Array;
}

export interface Trace {
  readonly words: Uint32Array;
  /** How often each site was reached, including times the log leaves out. */
  readonly counts: Uint32Array;
  readonly eventCount: number;
  /** Where each event starts in `words`. */
  readonly offsets: Uint32Array;
  /** The frame each event happened in. */
  readonly frameOf: Uint32Array;
  readonly frames: Frames;
  /** For each frame that ran a site more often than the log shows, how often it did. */
  readonly repeats: ReadonlyMap<number, ReadonlyMap<number, number>>;
  /** For each frame whose log misses calls that aren't repeats, the event from which it does. */
  readonly gaps: ReadonlyMap<number, number>;
  /** The first event at which the log leaves out more than repeats, for want of room. */
  readonly completeUntil: number;
  readonly probes: ReadonlyArray<RawProbe>;
}

interface Columns {
  readonly functionIndex: Uint32Array;
  readonly parent: Int32Array;
  readonly depth: Uint16Array;
  readonly start: Uint32Array;
  readonly end: Uint32Array;
  readonly isPartial: Uint8Array;
}

const allocate = (count: number): Columns => ({
  functionIndex: new Uint32Array(count),
  parent: new Int32Array(count),
  depth: new Uint16Array(count),
  start: new Uint32Array(count),
  end: new Uint32Array(count),
  isPartial: new Uint8Array(count),
});

const measure = (atlas: Atlas.Atlas, words: Uint32Array) => {
  let events = 0;
  let calls = 0;

  for (let offset = 0; offset < words.length; events += 1) {
    const site = words[offset] ?? 0;

    if (site >= atlas.index.firstSite) {
      if (atlas.roleOfSite[site] === Atlas.roles.Enter) calls += 1;

      offset += 1 + (atlas.wordsOfSite[site] ?? 0);
    } else if (site === event.probe) offset += 3 + (words[offset + 2] ?? 0);
    else {
      if (site === event.resumed) calls += 1;

      offset += site === event.repeated ? 3 : 2;
    }
  }

  return { events, calls };
};

/** Reads the recorder's log into calls and events. */
export const decode = (atlas: Atlas.Atlas, words: Uint32Array, counts: Uint32Array): Trace => {
  const size = measure(atlas, words);
  const frames = allocate(size.calls);
  const offsets = new Uint32Array(size.events);
  const frameOf = new Uint32Array(size.events);
  const probes: Array<RawProbe> = [];
  const repeats = new Map<number, Map<number, number>>();
  const gaps = new Map<number, number>();
  let completeUntil = size.events;
  let at = 0;
  let frame = -1;
  let next = 0;

  const enter = (functionIndex: number, isPartial: boolean): void => {
    frames.functionIndex[next] = functionIndex;
    frames.parent[next] = frame;
    frames.depth[next] = frame === -1 ? 0 : (frames.depth[frame] ?? 0) + 1;
    frames.start[next] = at;
    frames.isPartial[next] = isPartial ? 1 : 0;
    frame = next;
    next += 1;
  };

  const leave = (): void => {
    if (frame === -1) return;

    frames.end[frame] = at;
    frame = frames.parent[frame] ?? -1;
  };

  for (let offset = 0; offset < words.length; at += 1) {
    const site = words[offset] ?? 0;
    const argument = words[offset + 1] ?? 0;

    offsets[at] = offset;

    if (site >= atlas.index.firstSite) {
      const role = atlas.roleOfSite[site];

      offset += 1 + (atlas.wordsOfSite[site] ?? 0);

      if (role === Atlas.roles.Enter) enter(atlas.functionOfSite[site] ?? 0, false);

      frameOf[at] = Math.max(frame, 0);

      if (role === Atlas.roles.Exit) leave();
    } else if (site === event.probe) {
      const length = words[offset + 2] ?? 0;

      frameOf[at] = Math.max(frame, 0);
      probes.push({
        kind: argument,
        at,
        frame,
        words: words.subarray(offset + 3, offset + 3 + length),
      });
      offset += 3 + length;
    } else if (site === event.repeated) {
      const known = repeats.get(frame) ?? new Map<number, number>();

      known.set(argument, words[offset + 2] ?? 0);
      repeats.set(frame, known);
      frameOf[at] = Math.max(frame, 0);
      offset += 3;
    } else {
      offset += 2;

      if (site === event.cut) completeUntil = Math.min(completeUntil, at);

      if (site === event.gap) gaps.set(frame, at);

      if (site === event.resumed) enter(atlas.functionOfSite[argument] ?? 0, true);
      else if (site === event.unwound) {
        for (let index = 0; index < argument; index += 1) leave();
      }

      frameOf[at] = Math.max(frame, 0);
    }
  }

  while (frame !== -1) leave();

  return {
    words,
    counts,
    eventCount: size.events,
    offsets,
    frameOf,
    frames: { count: next, ...frames },
    repeats,
    gaps,
    completeUntil,
    probes,
  };
};

const scratch = new DataView(new ArrayBuffer(8));

/** Whether the event only says that the log picks a call up part way through. */
export const isResumption = (trace: Trace, at: number): boolean =>
  trace.words[trace.offsets[at] ?? 0] === event.resumed;

/** Reads the 64-bit float at `offset`, which the recorder splits over two words. */
export const doubleAt = (words: Uint32Array, offset: number): number => {
  scratch.setUint32(0, words[offset] ?? 0, true);
  scratch.setUint32(4, words[offset + 1] ?? 0, true);

  return scratch.getFloat64(0, true);
};

/** Reads the 64-bit integer at `offset`. */
export const bigintAt = (words: Uint32Array, offset: number, isSigned: boolean): bigint => {
  scratch.setUint32(0, words[offset] ?? 0, true);
  scratch.setUint32(4, words[offset + 1] ?? 0, true);

  return isSigned ? scratch.getBigInt64(0, true) : scratch.getBigUint64(0, true);
};

export interface Totals {
  readonly functions: number;
  readonly files: number;
  readonly calls: number;
}

/** How much of Postgres a run went through. A header's function counts once for each name it is compiled under. */
export const totals = (atlas: Atlas.Atlas, trace: Trace): Totals => {
  const names = new Set<string>();
  const files = new Set<number>();
  let calls = 0;

  for (let index = 0; index < atlas.functionCount; index += 1) {
    const hits = trace.counts[atlas.baseOfFunction[index] ?? 0] ?? 0;

    if (hits === 0) continue;

    const file = atlas.index.fileOf[index] ?? 0;

    calls += hits;
    names.add(`${file}:${atlas.index.lines[index]}:${atlas.index.names[index]}`);
    files.add(file);
  }

  return { functions: names.size, files: files.size, calls };
};
