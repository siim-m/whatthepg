import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Coverage from '@whatthepg/trace/Coverage';
import * as Schema from 'effect/Schema';
import { outputRoot } from './Paths.ts';

const atlasRoot = `${outputRoot}/atlas`;

const read = (path: string): string =>
  gunzipSync(readFileSync(`${atlasRoot}/${path}.gz`)).toString('latin1');

const index = Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(read('index.json'));

const tabWidth = 4;

/** SYNC: MapRenderer.ts and CanvasRenderer.ts in packages/site/src/lib/map unpack a line's shape with these steps. */
const indentStep = 3;

const lengthStep = 6;

const maxStep = 15;

const shapeOf = (line: string): number => {
  let column = 0;
  let position = 0;

  for (; position < line.length; position += 1) {
    if (line[position] === '\t') column += tabWidth - (column % tabWidth);
    else if (line[position] === ' ') column += 1;
    else break;
  }

  const length = line.trimEnd().length - position;

  if (length <= 0) return 0;

  const indent = Math.min(maxStep, Math.round(column / indentStep));
  const extent = Math.min(maxStep, Math.max(1, Math.round(length / lengthStep)));

  return indent * 16 + extent;
};

const shapes: Array<number> = [];
const lineSpans: Array<number> = [];

const putVarint = (value: number): void => {
  let rest = value;

  while (rest > 127) {
    lineSpans.push((rest & 127) | 128);
    rest >>>= 7;
  }

  lineSpans.push(rest);
};

const putSigned = (value: number): void => {
  putVarint(value >= 0 ? value * 2 : -value * 2 - 1);
};

const functionsByFile = index.files.map((file, fileIndex) => {
  const lines = read(`source/${fileIndex}.txt`).split('\n');

  for (let line = 0; line < file.lines; line += 1) shapes.push(shapeOf(lines[line] ?? ''));

  const detail = Schema.decodeSync(Schema.fromJsonString(Atlas.FileDetail))(
    read(`files/${fileIndex}.json`)
  );

  return new Map(detail.functions.map((entry) => [`${entry.line}:${entry.name}`, entry]));
});

for (const [functionIndex, name] of index.names.entries()) {
  const detail = functionsByFile[index.fileOf[functionIndex] ?? 0]?.get(
    `${index.lines[functionIndex]}:${name}`
  );
  const runs: Array<{ start: number; length: number; readonly count: ReadonlyArray<number> }> = [];

  if (detail !== undefined) {
    for (const [line, count] of Coverage.lineCounts(detail)) {
      const last = runs.at(-1);

      if (
        last !== undefined &&
        last.start + last.length === line &&
        last.count.join() === count.join()
      ) {
        last.length += 1;
      } else runs.push({ start: line, length: 1, count });
    }
  }

  putVarint(runs.length);
  let previousEnd = index.lines[functionIndex] ?? 0;

  for (const { start, length, count } of runs) {
    putVarint(Math.max(0, start - previousEnd));
    putVarint(length);
    putVarint(count.length);

    for (const term of count) putSigned(term);

    previousEnd = start + length;
  }
}

const write = (name: string, bytes: ReadonlyArray<number>): void => {
  const packed = gzipSync(Uint8Array.from(bytes), { level: 9 });

  writeFileSync(`${atlasRoot}/${name}.bin.gz`, packed);
  console.log(`${name}: ${bytes.length} bytes, ${packed.length} packed`);
};

write('shapes', shapes);
write('lines', lineSpans);
