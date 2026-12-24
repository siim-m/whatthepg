import type * as Atlas from '@wyq/trace/Atlas';
import { territories } from './Territories.ts';

/** A stretch of consecutive source lines drawn as one column. */
export interface Strip {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Index into all lines of all files, laid end to end in atlas order. */
  readonly firstLine: number;
  readonly lineCount: number;
  readonly file: number;
}

export interface Area {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly lines: number;
}

export interface MapLayout {
  readonly width: number;
  readonly height: number;
  readonly lineHeight: number;
  readonly columnWidth: number;
  readonly strips: ReadonlyArray<Strip>;
  readonly areas: ReadonlyArray<Area>;
  /** Where each file's lines start among all lines. */
  readonly lineOffsets: Uint32Array;
  /** The strips of each file, in line order. */
  readonly stripsOfFile: ReadonlyArray<ReadonlyArray<Strip>>;
}

export interface LayoutOptions {
  readonly width: number;
  readonly height: number;
  readonly rows: number;
  readonly columnWidth: number;
  readonly areaGap: number;
  readonly rowGap: number;
  readonly fileGapLines: number;
}

export const lineOffsetsOf = (files: Atlas.Index['files']): Uint32Array => {
  const offsets = new Uint32Array(files.length + 1);

  for (const [index, file] of files.entries()) {
    offsets[index + 1] = (offsets[index] ?? 0) + file.lines;
  }

  return offsets;
};

interface Group {
  readonly name: string;
  readonly files: ReadonlyArray<number>;
  readonly lines: number;
}

const groupFiles = (index: Atlas.Index, fileGap: number): ReadonlyArray<Group> => {
  const membersOf = new Map<number, Array<number>>();

  for (const [file, { path }] of index.files.entries()) {
    const territory = territories.findIndex(({ holds }) => holds(path));

    membersOf.set(territory, [...(membersOf.get(territory) ?? []), file]);
  }

  return territories.flatMap(({ name }, territory) => {
    const files = (membersOf.get(territory) ?? []).toSorted((one, other) =>
      (index.files[one]?.path ?? '').localeCompare(index.files[other]?.path ?? '')
    );

    return files.length === 0
      ? []
      : [
          {
            name,
            files,
            lines: files.reduce(
              (total, file) => total + (index.files[file]?.lines ?? 0) + fileGap,
              0
            ),
          },
        ];
  });
};

const splitIntoEvenRows = (
  groups: ReadonlyArray<Group>,
  rows: number
): ReadonlyArray<ReadonlyArray<Group>> => {
  const total = groups.reduce((sum, group) => sum + group.lines, 0);
  const result: Array<Array<Group>> = Array.from({ length: rows }, () => []);
  let passed = 0;

  for (const group of groups) {
    const middle = passed + group.lines / 2;
    const row = Math.min(rows - 1, Math.floor((middle / total) * rows));

    result[row]?.push(group);
    passed += group.lines;
  }

  return result.filter((row) => row.length > 0);
};

/** Lays all source out in newspaper columns: down each column, then on to the next. */
export const make = (index: Atlas.Index, options: LayoutOptions): MapLayout => {
  const { width, height, columnWidth, areaGap, rowGap, fileGapLines } = options;
  const lineOffsets = lineOffsetsOf(index.files);
  const rows = splitIntoEvenRows(groupFiles(index, fileGapLines), options.rows);
  const rowHeight = (height - rowGap * (rows.length - 1)) / rows.length;
  const strips: Array<Strip> = [];
  const areas: Array<Area> = [];
  const stripsOfFile: Array<Array<Strip>> = index.files.map(() => []);
  let smallestLineHeight = Number.POSITIVE_INFINITY;

  for (const [rowIndex, row] of rows.entries()) {
    const top = rowIndex * (rowHeight + rowGap);
    const usableWidth = width - areaGap * (row.length - 1);
    const columnCount = Math.floor(usableWidth / columnWidth);
    let linesPerColumn = Math.ceil(row.reduce((sum, group) => sum + group.lines, 0) / columnCount);

    // WARNING: every area starts a new column, so partly filled columns need the lines packed tighter.
    while (
      row.reduce((sum, group) => sum + Math.ceil(group.lines / linesPerColumn), 0) > columnCount
    ) {
      linesPerColumn = Math.ceil(linesPerColumn * 1.01);
    }

    const lineHeight = rowHeight / linesPerColumn;

    smallestLineHeight = Math.min(smallestLineHeight, lineHeight);
    let x = 0;

    for (const group of row) {
      const areaColumns = Math.ceil(group.lines / linesPerColumn);
      let column = 0;
      let filled = 0;

      areas.push({
        name: group.name,
        x,
        y: top,
        width: areaColumns * columnWidth,
        height: rowHeight,
        lines: group.lines,
      });

      for (const file of group.files) {
        let remaining = index.files[file]?.lines ?? 0;
        let firstLine = lineOffsets[file] ?? 0;

        while (remaining > 0) {
          if (filled >= linesPerColumn) {
            column += 1;
            filled = 0;
          }

          const lineCount = Math.min(remaining, linesPerColumn - filled);

          const strip: Strip = {
            x: x + column * columnWidth,
            y: top + filled * lineHeight,
            width: columnWidth,
            height: lineCount * lineHeight,
            firstLine,
            lineCount,
            file,
          };

          strips.push(strip);
          stripsOfFile[file]?.push(strip);
          firstLine += lineCount;
          remaining -= lineCount;
          filled += lineCount;
        }

        filled += fileGapLines;
      }

      x += areaColumns * columnWidth + areaGap;
    }
  }

  return {
    width,
    height,
    lineHeight: smallestLineHeight,
    columnWidth,
    strips,
    areas,
    lineOffsets,
    stripsOfFile,
  };
};

export interface Place {
  readonly x: number;
  readonly y: number;
}

/** The middle of a source line on the map. */
export const placeOf = (layout: MapLayout, file: number, line: number): Place | undefined => {
  const at = (layout.lineOffsets[file] ?? 0) + line - 1;

  const strip = layout.stripsOfFile[file]?.find(
    (candidate) => at >= candidate.firstLine && at < candidate.firstLine + candidate.lineCount
  );

  return strip === undefined
    ? undefined
    : {
        x: strip.x + strip.width / 2,
        y: strip.y + ((at - strip.firstLine + 0.5) / strip.lineCount) * strip.height,
      };
};

/** The source line drawn at a point of the map. */
export const lineAt = (
  layout: MapLayout,
  place: Place
): { readonly file: number; readonly line: number } | undefined => {
  const strip = layout.strips.find(
    (candidate) =>
      place.x >= candidate.x &&
      place.x < candidate.x + candidate.width &&
      place.y >= candidate.y &&
      place.y < candidate.y + candidate.height
  );

  if (strip === undefined) return undefined;

  const at = strip.firstLine + Math.floor(((place.y - strip.y) / strip.height) * strip.lineCount);

  return { file: strip.file, line: at - (layout.lineOffsets[strip.file] ?? 0) + 1 };
};
