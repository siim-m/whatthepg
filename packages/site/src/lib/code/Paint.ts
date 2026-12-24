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
  /** The columns before the text starts, less those that the whole excerpt shares. */
  readonly indent: number;
  readonly segments: ReadonlyArray<Segment>;
}

/** Lines of a file, both ends included. */
export interface Range {
  readonly from: number;
  readonly to: number;
}

const inks: ReadonlyArray<Ink> = ['None', 'A', 'B', 'Both'];

const commentBit = 4;

const tabWidth = 4;

interface Sheet {
  readonly marks: ReadonlyArray<Uint8Array>;
  readonly firstLine: number;
}

type Span = readonly [startLine: number, startColumn: number, endLine: number, endColumn: number];

const markSpan = (
  sheet: Sheet,
  [startLine, startColumn, endLine, endColumn]: Span,
  mark: number
): void => {
  const lastLine = Math.min(endLine, sheet.firstLine + sheet.marks.length - 1);

  for (let line = Math.max(startLine, sheet.firstLine); line <= lastLine; line += 1) {
    sheet.marks[line - sheet.firstLine]?.fill(
      mark,
      line === startLine ? startColumn - 1 : 0,
      line === endLine ? endColumn - 1 : undefined
    );
  }
};

type Columns = readonly [from: number, to: number];

interface Comments {
  readonly spans: ReadonlyArray<Columns>;
  readonly goesOn: boolean;
}

const commentOrQuote = /\/\*.*?(?:\*\/|$)|\/\/.*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/gu;

const isOpenComment = (text: string): boolean =>
  text.startsWith('/*') && (text.length < 4 || !text.endsWith('*/'));

const commentsOn = (text: string, startsInside: boolean): Comments => {
  if (startsInside && !text.includes('*/')) return { spans: [[0, text.length]], goesOn: true };

  const codeStart = startsInside ? text.indexOf('*/') + 2 : 0;
  const spans: Array<Columns> = startsInside ? [[0, codeStart]] : [];
  let goesOn = false;

  if (!text.includes('/', codeStart)) return { spans, goesOn };

  for (const { 0: found, index } of text.slice(codeStart).matchAll(commentOrQuote)) {
    if (!found.startsWith('/')) continue;

    spans.push([codeStart + index, codeStart + index + found.length]);
    goesOn = isOpenComment(found);
  }

  return { spans, goesOn };
};

const markComments = (sheet: Sheet, lines: ReadonlyArray<string>, functionLine: number): void => {
  const lastLine = sheet.firstLine + sheet.marks.length - 1;
  let isInside = false;

  // WARNING: the shown lines may start inside a comment, so reading starts where the function does.
  for (let line = Math.min(functionLine, sheet.firstLine); line <= lastLine; line += 1) {
    const text = lines[line - 1] ?? '';
    const { spans, goesOn } = commentsOn(text, isInside);

    for (const [from, to] of spans) {
      const marks = sheet.marks[line - sheet.firstLine];

      marks?.fill(0, text.slice(0, from).trimEnd().length, from);
      marks?.fill(commentBit, from, to);
    }

    isInside = goesOn;
  }
};

// WARNING: clang's regions stop just short of the semicolon that ends a statement.
const joinSemicolons = (sheet: Sheet, lines: ReadonlyArray<string>): void => {
  for (const [index, marks] of sheet.marks.entries()) {
    const text = lines[sheet.firstLine + index - 1] ?? '';

    for (let at = 1; at < text.length; at += 1) {
      if (text[at] === ';') marks[at] = marks[at - 1] ?? 0;
    }
  }
};

const columnsBefore = (text: string): number => {
  let columns = 0;

  for (const character of text) {
    if (character === '\t') columns += tabWidth - (columns % tabWidth);
    else if (character === ' ') columns += 1;
    else return columns;
  }

  return columns;
};

const segmentsOf = (text: string, marks: Uint8Array): ReadonlyArray<Segment> => {
  const segments: Array<Segment> = [];
  let start = text.length - text.trimStart().length;
  let column = columnsBefore(text);

  for (let at = start + 1; at <= text.length; at += 1) {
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

/** The indentation that all of an excerpt's lines share, in columns. */
export const sharedIndent = (lines: ReadonlyArray<string>, { from, to }: Range): number => {
  let shared = Number.POSITIVE_INFINITY;

  for (const line of lines.slice(from - 1, to)) {
    if (line.trim() !== '') shared = Math.min(shared, columnsBefore(line));
  }

  return Number.isFinite(shared) ? shared : 0;
};

/** Paints lines of a function's source with the inks of one or two runs, down to parts of a line. */
export const paint = (
  detail: Atlas.FunctionDetail,
  lines: ReadonlyArray<string>,
  runs: ReadonlyArray<Coverage.RegionHits>,
  { from, to }: Range,
  indentLeftOut = 0
): ReadonlyArray<PaintedLine> => {
  const sheet: Sheet = {
    firstLine: from,
    marks: lines.slice(from - 1, to).map((line) => new Uint8Array(line.length)),
  };

  const markOf = (count: ReadonlyArray<number>): number =>
    runs.reduce(
      (mark, hits, index) => mark | (Coverage.evaluate(count, hits) > 0 ? 1 << index : 0),
      0
    );

  const bodyLine = detail.regions[0]?.[1] ?? detail.line;

  markSpan(sheet, [from, 1, bodyLine, 1], from <= detail.line ? markOf([0]) : 0);

  for (const [kind, startLine, startColumn, endLine, endColumn, count] of detail.regions) {
    if (kind === 'Gap' || startLine > to || endLine < from) continue;

    markSpan(
      sheet,
      [startLine, startColumn, endLine, endColumn],
      kind === 'Skipped' ? 0 : markOf(count)
    );
  }

  joinSemicolons(sheet, lines);
  markComments(sheet, lines, detail.line);

  return sheet.marks.map((marks, index) => {
    const text = lines[from + index - 1] ?? '';
    const isBlank = text.trim() === '';

    return {
      number: from + index,
      indent: isBlank ? 0 : columnsBefore(text) - indentLeftOut,
      segments: isBlank ? [] : segmentsOf(text, marks),
    };
  });
};

/** Splits code where a long line may wrap, which is after an opening parenthesis and around an arrow. */
export const breakable = ({ text, isComment }: Segment): ReadonlyArray<string> =>
  isComment ? [text] : text.split(/(->)|(?<=\()/u).filter(Boolean);
