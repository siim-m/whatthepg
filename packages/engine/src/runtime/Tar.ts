import type { File } from './Postgres.ts';

const blockSize = 512;

const decoder = new TextDecoder();

const text = (block: Uint8Array, start: number, length: number): string => {
  const field = block.subarray(start, start + length);
  const end = field.indexOf(0);

  return decoder.decode(end === -1 ? field : field.subarray(0, end));
};

const octal = (block: Uint8Array, start: number, length: number): number =>
  Number.parseInt(text(block, start, length).trim() || '0', 8);

const directoryType = '5';

/** Lists the files and folders of a ustar archive, with their paths rooted at `/`. */
export const read = function* (archive: Uint8Array): Generator<File> {
  for (let offset = 0; offset + blockSize <= archive.length;) {
    const header = archive.subarray(offset, offset + blockSize);

    if (header[0] === 0) return;

    const prefix = text(header, 345, 155);
    const name = text(header, 0, 100).replace(/\/$/u, '');
    const size = octal(header, 124, 12);
    const start = offset + blockSize;

    yield {
      path: `/${prefix === '' ? '' : `${prefix}/`}${name}`,
      mode: octal(header, 100, 8),
      data:
        text(header, 156, 1) === directoryType ? undefined : archive.subarray(start, start + size),
    };
    offset = start + Math.ceil(size / blockSize) * blockSize;
  }
};
