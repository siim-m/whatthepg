import type * as Atlas from '@wyq/trace/Atlas';
import * as Labels from './Labels.ts';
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
  readonly label: Labels.Label;
}

export interface MapLayout {
  readonly width: number;
  readonly height: number;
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
  readonly columnWidth: number;
  readonly areaGap: number;
  readonly fileGapLines: number;
  /** How wide an area's name is, with the space it needs after it. */
  readonly labelWidth: (name: string) => number;
  readonly laneHeight: number;
  /** How far a name may stick out on the right. */
  readonly overhang: number;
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

interface Row {
  readonly groups: ReadonlyArray<Group>;
  readonly linesPerColumn: number;
  readonly spans: ReadonlyArray<{ readonly x: number; readonly columns: number }>;
  readonly labels: ReadonlyArray<Labels.Label>;
}

const planRow = (groups: ReadonlyArray<Group>, options: LayoutOptions): Row => {
  const { width, columnWidth, areaGap, labelWidth, overhang } = options;

  const columnCount = Math.max(
    groups.length,
    Math.floor((width - areaGap * (groups.length - 1)) / columnWidth)
  );

  let linesPerColumn = Math.ceil(groups.reduce((sum, { lines }) => sum + lines, 0) / columnCount);

  // WARNING: every area starts a new column, so partly filled columns need the lines packed tighter.
  while (
    groups.reduce((sum, { lines }) => sum + Math.ceil(lines / linesPerColumn), 0) > columnCount
  ) {
    linesPerColumn = Math.ceil(linesPerColumn * 1.01);
  }

  let x = 0;

  const spans = groups.map(({ lines }) => {
    const span = { x, columns: Math.ceil(lines / linesPerColumn) };

    x += span.columns * columnWidth + areaGap;

    return span;
  });

  const named = groups.map(({ name }, index) => ({ name, x: spans[index]?.x ?? 0 }));

  return {
    groups,
    linesPerColumn,
    spans,
    labels: Labels.place(named, labelWidth, width + overhang),
  };
};

const maxRows = 6;

const maxLanes = 2;

const planInFewestRows = (
  groups: ReadonlyArray<Group>,
  options: LayoutOptions
): ReadonlyArray<Row> => {
  const plans = Array.from({ length: maxRows }, (_, index) =>
    splitIntoEvenRows(groups, index + 1).map((row) => planRow(row, options))
  );

  const lanesOf = (rows: ReadonlyArray<Row>): number =>
    Math.max(...rows.map(({ labels }) => Labels.lanesOf(labels)));

  return (
    plans.find((rows) => lanesOf(rows) <= maxLanes) ??
    plans.reduce((best, rows) => (lanesOf(rows) < lanesOf(best) ? rows : best))
  );
};

/** Lays all source out in newspaper columns: down each column, then on to the next. */
export const make = (index: Atlas.Index, options: LayoutOptions): MapLayout => {
  const { width, height, columnWidth, fileGapLines, laneHeight } = options;
  const lineOffsets = lineOffsetsOf(index.files);
  const rows = planInFewestRows(groupFiles(index, fileGapLines), options);

  const labelHeight =
    rows.reduce((sum, { labels }) => sum + Labels.lanesOf(labels), 0) * laneHeight;

  const rowHeight = Math.max(1, (height - labelHeight) / rows.length);
  const strips: Array<Strip> = [];
  const areas: Array<Area> = [];
  const stripsOfFile: Array<Array<Strip>> = index.files.map(() => []);
  let top = 0;

  for (const { groups, linesPerColumn, spans, labels } of rows) {
    const lineHeight = rowHeight / linesPerColumn;

    top += Labels.lanesOf(labels) * laneHeight;

    for (const [at, group] of groups.entries()) {
      const [{ x, columns } = { x: 0, columns: 0 }, label] = [spans[at], labels[at]];
      let column = 0;
      let filled = 0;

      if (label !== undefined) {
        areas.push({
          name: group.name,
          x,
          y: top,
          width: columns * columnWidth,
          height: rowHeight,
          label,
        });
      }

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
    }

    top += rowHeight;
  }

  return { width, height, strips, areas, lineOffsets, stripsOfFile };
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

/** A place in the source, with `at` counting the line among all lines of all files. */
export interface SourceLine {
  readonly file: number;
  readonly line: number;
  readonly at: number;
}

const lineOf = (layout: MapLayout, { file }: Strip, at: number): SourceLine => ({
  file,
  line: at - (layout.lineOffsets[file] ?? 0) + 1,
  at,
});

/** The source line drawn at a point of the map. */
export const lineAt = (layout: MapLayout, place: Place): SourceLine | undefined => {
  const strip = layout.strips.find(
    (candidate) =>
      place.x >= candidate.x &&
      place.x < candidate.x + candidate.width &&
      place.y >= candidate.y &&
      place.y < candidate.y + candidate.height
  );

  if (strip === undefined) return undefined;

  return lineOf(
    layout,
    strip,
    strip.firstLine + Math.floor(((place.y - strip.y) / strip.height) * strip.lineCount)
  );
};

const distanceTo = (value: number, from: number, to: number): number =>
  Math.max(from - value, 0, value - to);

/** The closest of the wanted lines to a point, no further away than `reach` pixels. */
export const nearestLine = (
  layout: MapLayout,
  { x, y }: Place,
  reach: number,
  isWanted: (at: number) => boolean
): SourceLine | undefined => {
  let nearest: SourceLine | undefined;
  let shortest = reach;

  for (const strip of layout.strips) {
    const aside = distanceTo(x, strip.x, strip.x + strip.width);

    if (aside > shortest || distanceTo(y, strip.y, strip.y + strip.height) > shortest) continue;

    const lineHeight = strip.height / strip.lineCount;
    const first = Math.max(0, Math.floor((y - reach - strip.y) / lineHeight));
    const last = Math.min(strip.lineCount - 1, Math.floor((y + reach - strip.y) / lineHeight));

    for (let line = first; line <= last; line += 1) {
      if (!isWanted(strip.firstLine + line)) continue;

      const top = strip.y + line * lineHeight;
      const distance = Math.hypot(aside, distanceTo(y, top, top + lineHeight));

      if (distance > shortest || (distance === shortest && nearest !== undefined)) continue;

      shortest = distance;
      nearest = lineOf(layout, strip, strip.firstLine + line);
    }
  }

  return nearest;
};
