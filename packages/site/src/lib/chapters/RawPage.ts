/** What a byte of an 8 kB page belongs to. */
export type Part = 'header' | 'pointer' | 'free' | 'other' | 'old' | 'live' | 'erased';

export interface RawPage {
  readonly bytes: Uint8Array;
  readonly parts: ReadonlyArray<Part>;
  /** Room for a new row, as PageGetHeapFreeSpace() counts it: less what the row's pointer takes. */
  readonly freeBytes: number;
  /** Versions of the followed row that the page still lists. */
  readonly oldVersions: number;
}

const headerSize = 24;

const pointerSize = 4;

const normalPointer = 1;

const hexByte = 2;

// SYNC: these offsets are those of PageHeaderData and HeapTupleHeaderData in Postgres' headers.
const offsets = { lower: 12, upper: 14, successor: 16, rowHeaderSize: 22 };

export const fromHex = (hex: string): Uint8Array =>
  Uint8Array.from({ length: hex.length / hexByte }, (_, index) =>
    Number.parseInt(hex.slice(index * hexByte, (index + 1) * hexByte), 16)
  );

/** Works out what each byte of a page is, following the row of one user through its versions. */
export const read = (bytes: Uint8Array, userId: number): RawPage => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lower = view.getUint16(offsets.lower, true);
  const upper = view.getUint16(offsets.upper, true);

  const parts = Array.from({ length: bytes.length }, (_, at): Part => {
    if (at < headerSize) return 'header';

    if (at < lower) return 'pointer';

    return at < upper ? 'free' : 'erased';
  });

  let oldVersions = 0;

  for (let at = headerSize, index = 1; at < lower; at += pointerSize, index += 1) {
    const pointer = view.getUint32(at, true);
    const start = pointer & 0x7fff;
    const flags = (pointer >>> 15) & 3;
    const length = pointer >>> 17;

    if (flags !== normalPointer) continue;

    const dataStart = start + (bytes[start + offsets.rowHeaderSize] ?? 0);
    const isFollowed = view.getInt32(dataStart, true) === userId;
    const isLive = view.getUint16(start + offsets.successor, true) === index;

    if (isFollowed && !isLive) oldVersions += 1;

    parts.fill(isFollowed ? (isLive ? 'live' : 'old') : 'other', start, start + length);
  }

  return { bytes, parts, freeBytes: Math.max(0, upper - lower - pointerSize), oldVersions };
};
