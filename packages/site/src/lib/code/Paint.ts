import type * as Atlas from '@wyq/trace/Atlas';
import * as Coverage from '@wyq/trace/Coverage';

/** Which runs went through a piece of code: query A alone, query B alone, both, or neither. */
export type Ink = 'A' | 'B' | 'Both' | 'None';

export interface Segment {
  readonly text: string;
  readonly ink: Ink;
  readonly isComment: boolean;
}

export interface PaintedLine {
  readonly number: number;
  readonly segments: ReadonlyArray<Segment>;
  /** How often each run came through the line; undefined where the line holds no code. */
  readonly hits: ReadonlyArray<number> | undefined;
}

const inks: ReadonlyArray<Ink> = ['None', 'A', 'B', 'Both'];

const commentBit = 4;

const tabWidth = 4;

interface Sheet {
  readonly marks: ReadonlyArray<Uint8Array>;
  readonly firstLine: number;
}

const markSpan = (
  sheet: Sheet,
  [startLine, startColumn, endLine, endColumn]: readonly [number, number, number, number],
  mark: number
): void => {
  for (let line = startLine; line <= endLine; line += 1) {
    const marks = sheet.marks[line - sheet.firstLine];

    if (marks === undefined) continue;

    const from = line === startLine ? startColumn - 1 : 0;
    const to = line === endLine ? endColumn - 1 : marks.length;

    marks.fill(mark, from, to);
  }
};

const markComments = (sheet: Sheet, lines: ReadonlyArray<string>, functionLine: number): void => {
  const lastLine = sheet.firstLine + sheet.marks.length - 1;
  let isInside = false;

  // WARNING: the shown lines may start inside a comment, so reading starts where the function does.
  for (let line = Math.min(functionLine, sheet.firstLine); line <= lastLine; line += 1) {
    const text = lines[line - 1] ?? '';
    const marks = sheet.marks[line - sheet.firstLine] ?? new Uint8Array(text.length);
    let isQuoted = false;

    for (let at = 0; at < text.length; at += 1) {
      if (isInside) {
        marks[at] = commentBit;

        if (text.startsWith('*/', at)) {
          marks[at + 1] = commentBit;
          at += 1;
          isInside = false;
        }
      } else if (text[at] === '"' && text[at - 1] !== '\\') isQuoted = !isQuoted;
      else if (!isQuoted && text.startsWith('/*', at)) {
        isInside = true;
        marks[at] = commentBit;
      }
    }
  }
};

const semicolon = ';'.charCodeAt(0);

// WARNING: clang's regions stop just short of the semicolon that ends a statement.
const joinSemicolons = (sheet: Sheet, lines: ReadonlyArray<string>): void => {
  for (const [index, marks] of sheet.marks.entries()) {
    const text = lines[sheet.firstLine + index - 1] ?? '';

    for (let at = 1; at < text.length; at += 1) {
      if (text.charCodeAt(at) === semicolon) marks[at] = marks[at - 1] ?? 0;
    }
  }
};

const clearIndentation = (sheet: Sheet, lines: ReadonlyArray<string>): void => {
  for (const [index, marks] of sheet.marks.entries()) {
    const text = lines[sheet.firstLine + index - 1] ?? '';

    marks.fill(0, 0, text.length - text.trimStart().length);
  }
};

const segmentsOf = (text: string, marks: Uint8Array): ReadonlyArray<Segment> => {
  const segments: Array<Segment> = [];
  let start = 0;
  let column = 0;

  for (let at = 1; at <= text.length; at += 1) {
    if (at < text.length && marks[at] === marks[start]) continue;

    let expanded = '';

    for (const character of text.slice(start, at)) {
      const width = character === '\t' ? tabWidth - (column % tabWidth) : 1;

      expanded += character === '\t' ? ' '.repeat(width) : character;
      column += width;
    }

    const mark = marks[start] ?? 0;

    segments.push({
      text: expanded,
      ink: inks[mark & 3] ?? 'None',
      isComment: (mark & commentBit) !== 0,
    });
    start = at;
  }

  return segments;
};

/** Paints a function's source with the inks of one or two runs, down to parts of a line. */
export const paint = (
  detail: Atlas.FunctionDetail,
  lines: ReadonlyArray<string>,
  runs: ReadonlyArray<Coverage.RegionHits>,
  range: { readonly from: number; readonly to: number }
): ReadonlyArray<PaintedLine> => {
  const sheet: Sheet = {
    firstLine: range.from,
    marks: Array.from(
      { length: range.to - range.from + 1 },
      (_, index) => new Uint8Array((lines[range.from + index - 1] ?? '').length)
    ),
  };

  const markOf = (count: ReadonlyArray<number>): number =>
    runs.reduce(
      (mark, hits, index) => mark | (Coverage.evaluate(count, hits) > 0 ? 1 << index : 0),
      0
    );

  const bodyLine = detail.regions[0]?.[1] ?? detail.line;

  markSpan(sheet, [range.from, 1, bodyLine, 1], range.from <= detail.line ? markOf([0]) : 0);

  for (const [kind, startLine, startColumn, endLine, endColumn, count] of detail.regions) {
    if (kind === 'Gap') continue;

    markSpan(
      sheet,
      [startLine, startColumn, endLine, endColumn],
      kind === 'Skipped' ? 0 : markOf(count)
    );
  }

  joinSemicolons(sheet, lines);
  clearIndentation(sheet, lines);
  markComments(sheet, lines, detail.line);

  const hits = runs.map((run) => Coverage.lineHits(detail, run));

  return sheet.marks.map((marks, index) => {
    const number = range.from + index;
    const counts = hits.map((run) => run.get(number));

    return {
      number,
      segments: segmentsOf(lines[number - 1] ?? '', marks),
      hits: counts.some((count) => count === undefined)
        ? undefined
        : counts.map((count) => count ?? 0),
    };
  });
};

/** A line without its indentation, which is a number of columns instead. */
export interface IndentedLine extends PaintedLine {
  readonly indent: number;
}

const indentOf = ({ segments }: PaintedLine): number => {
  const text = segments.map((segment) => segment.text).join('');

  return text.length - text.trimStart().length;
};

/** Takes the indentation out of an excerpt's lines, and leaves out the part that they all share. */
export const dedent = (lines: ReadonlyArray<PaintedLine>): ReadonlyArray<IndentedLine> => {
  const isBlank = ({ segments }: PaintedLine): boolean =>
    segments.every(({ text }) => text.trim() === '');

  const shared = Math.min(...lines.filter((line) => !isBlank(line)).map(indentOf));

  return lines.map((line) => {
    if (isBlank(line)) return { ...line, segments: [], indent: 0 };

    const indent = indentOf(line);
    let left = indent;

    const segments = line.segments.map((segment) => {
      const cut = Math.min(left, segment.text.length);

      left -= cut;

      return { ...segment, text: segment.text.slice(cut) };
    });

    return {
      ...line,
      segments: segments.filter(({ text }) => text !== ''),
      indent: indent - shared,
    };
  });
};

/** Splits code where a long line may wrap, which is after an opening parenthesis and around an arrow. */
export const breakable = ({ text, isComment }: Segment): ReadonlyArray<string> =>
  isComment ? [text] : text.split(/(->)|(?<=\()/u).filter(Boolean);
