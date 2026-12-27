import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Coverage from '@whatthepg/trace/Coverage';
import type * as Trace from '@whatthepg/trace/Trace';

/** For every function, which counts apply to which lines; packed by the engine's MakeMap.ts. */
export interface LineCounts {
  readonly bytes: Uint8Array;
  /** Where each function's entry starts in `bytes`. */
  readonly offsets: Uint32Array;
}

const readVarint = (bytes: Uint8Array, cursor: { at: number }): number => {
  let value = 0;
  let shift = 0;

  for (;;) {
    const byte = bytes[cursor.at] ?? 0;

    cursor.at += 1;
    value |= (byte & 127) << shift;

    if (byte < 128) return value;

    shift += 7;
  }
};

const readSigned = (bytes: Uint8Array, cursor: { at: number }): number => {
  const value = readVarint(bytes, cursor);

  return value % 2 === 0 ? value / 2 : -(value + 1) / 2;
};

export const unpack = (bytes: Uint8Array, functionCount: number): LineCounts => {
  const offsets = new Uint32Array(functionCount);
  const cursor = { at: 0 };

  for (let index = 0; index < functionCount; index += 1) {
    offsets[index] = cursor.at;

    for (let run = readVarint(bytes, cursor); run > 0; run -= 1) {
      readVarint(bytes, cursor);
      readVarint(bytes, cursor);

      for (let term = readVarint(bytes, cursor); term > 0; term -= 1) readVarint(bytes, cursor);
    }
  }

  return { bytes, offsets };
};

/** Lines that a run reached, each with the event number that first got there. */
export interface LitLines {
  /** Index among all lines of all files. */
  readonly lines: Uint32Array;
  readonly firstEvent: Uint32Array;
}

const never = 0xffffffff;

/** Works out which source lines ran, and when each was first reached. */
export const litLines = (
  atlas: Atlas.Atlas,
  counts: LineCounts,
  lineOffsets: Uint32Array,
  trace: Trace.Trace
): LitLines => {
  const firstEventOfSite = new Uint32Array(atlas.siteCount).fill(never);

  for (let event = trace.eventCount - 1; event >= 0; event -= 1) {
    const site = trace.words[trace.offsets[event] ?? 0] ?? 0;

    if (site >= atlas.index.firstSite) firstEventOfSite[site] = event;
  }

  const found = new Map<number, number>();

  for (let index = 0; index < atlas.functionCount; index += 1) {
    const base = atlas.baseOfFunction[index] ?? 0;

    if ((trace.counts[base] ?? 0) === 0) continue;

    const cursor = { at: counts.offsets[index] ?? 0 };
    const fileStart = lineOffsets[atlas.index.fileOf[index] ?? 0] ?? 0;
    const hits: Coverage.RegionHits = (region) => trace.counts[base + region] ?? 0;
    const entered = firstEventOfSite[base] ?? never;
    let line = atlas.index.lines[index] ?? 0;

    for (let run = readVarint(counts.bytes, cursor); run > 0; run -= 1) {
      line += readVarint(counts.bytes, cursor);
      const length = readVarint(counts.bytes, cursor);

      const terms = Array.from({ length: readVarint(counts.bytes, cursor) }, () =>
        readSigned(counts.bytes, cursor)
      );

      if (Coverage.evaluate(terms, hits) > 0) {
        const own = terms.length === 1 ? firstEventOfSite[base + (terms[0] ?? 0)] : undefined;
        const event = own === undefined || own === never ? entered : own;

        for (let offset = 0; offset < length; offset += 1) {
          const at = fileStart + line + offset - 1;
          const known = found.get(at);

          if (known === undefined || event < known) found.set(at, event === never ? 0 : event);
        }
      }

      line += length;
    }
  }

  const lines = new Uint32Array(found.size);
  const firstEvent = new Uint32Array(found.size);
  let at = 0;

  for (const [line, event] of found) {
    lines[at] = line;
    firstEvent[at] = event;
    at += 1;
  }

  return { lines, firstEvent };
};
