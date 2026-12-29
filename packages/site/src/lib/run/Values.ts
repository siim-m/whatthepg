import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Explain from '@whatthepg/trace/Explain';
import type * as Trace from '@whatthepg/trace/Trace';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';

/** Something the recorder saw at a line: an assignment, or two numbers being compared. */
export interface Note {
  readonly line: number;
  readonly event: number;
  readonly text: string;
  /** What the text is about, which a later note with the same subject says anew. */
  readonly subject: string;
  /** How a comparison came out; an assignment has none. */
  readonly isTrue?: boolean;
}

const wholeNumbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const significantDigits = 6;

/** Writes a number the way people read it: `100,000`, `10.689`, `0.0119`. */
export const formatNumber = (value: number): string => {
  if (!Number.isFinite(value)) return String(value);

  if (Number.isInteger(value)) return wholeNumbers.format(value);

  return Math.abs(value) >= 1000
    ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value)
    : String(Number(value.toPrecision(significantDigits)));
};

const identifierTypes = new Set(['Oid', 'TransactionId', 'BlockNumber', 'RelFileNumber', 'Buffer']);

// WARNING: the recorder doesn't know what type two compared numbers have, but code that compares OIDs says so in its names.
const comparesIdentifiers =
  /\b(?!avoid\b|void\b)\w*(?:oid|relid|types?|(?:type|relation|index|namespace)id)\b/iu;

const meaninglessTypes = new Set([
  'unknown',
  'Datum',
  'uintptr_t',
  'bits8',
  'bits16',
  'bits32',
  'uint64',
]);

export const formatValue = (
  value: Explain.Value,
  labels?: Readonly<Record<string, string>>
): string => {
  switch (value._tag) {
    case 'Integer':
      return labels?.[value.value] ?? formatNumber(value.value);
    case 'BigInteger':
      return new Intl.NumberFormat('en-US').format(value.value);
    case 'Double':
      return formatNumber(value.value);
    case 'Boolean':
      return String(value.value);
    case 'Pointer':
      return value.value === 0 ? 'NULL' : 'set';
  }
};

const operators = ['<=', '>=', '==', '!=', '<', '>'] as const;

type Operator = (typeof operators)[number];

const operatorAt = (line: string, column: number): Operator | undefined =>
  operators.find((operator) => line.startsWith(operator, column - 1));

const numeric = (value: Explain.Value): number | bigint | undefined =>
  value._tag === 'Boolean' ? undefined : value.value;

const holds = (left: number | bigint, operator: Operator, right: number | bigint): boolean => {
  switch (operator) {
    case '<=':
      return left <= right;
    case '>=':
      return left >= right;
    case '<':
      return left < right;
    case '>':
      return left > right;
    case '==':
      return left === right;
    case '!=':
      return left !== right;
  }
};

/** Everything the recorder saw a call do itself, up to and including `until`. */
export const notesOf = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  source: FunctionSource,
  frame: number,
  until = Number.POSITIVE_INFINITY
): ReadonlyArray<Note> => {
  const { values, comparisons } = source.detail;
  const valueBySite = new Map(values.map((value) => [value.site, value]));
  const comparisonBySite = new Map(comparisons.map((entry) => [entry.site, entry]));
  const notes: Array<Note> = [];

  for (const { event, site } of Explain.ownEvents(atlas, trace, frame)) {
    if (event > until) break;

    const assigned = valueBySite.get(site);

    if (assigned !== undefined) {
      const value = Explain.valueAt(atlas, trace, event);

      if (value === undefined || value._tag === 'Pointer' || meaninglessTypes.has(assigned.type))
        continue;

      const labels =
        assigned.enumName === undefined ? undefined : atlas.index.enums[assigned.enumName];

      const shown = identifierTypes.has(assigned.type)
        ? String(value.value)
        : formatValue(value, labels);

      notes.push({
        line: assigned.line,
        event,
        text: assigned.name === 'switch' ? shown : `${assigned.name} = ${shown}`,
        subject: assigned.name,
      });
      continue;
    }

    const compared = comparisonBySite.get(site);

    if (compared === undefined) continue;

    const operator = operatorAt(source.lines[compared.line - 1] ?? '', compared.column);
    const left = Explain.valueAt(atlas, trace, event, 0);
    const right = Explain.valueAt(atlas, trace, event, 1);

    if (operator === undefined || left === undefined || right === undefined) continue;

    const [one, other] = [numeric(left), numeric(right)];

    if (one === undefined || other === undefined) continue;

    const show = comparesIdentifiers.test(source.lines[compared.line - 1] ?? '')
      ? (value: Explain.Value) => String(value.value)
      : (value: Explain.Value) => formatValue(value);

    const isTrue = holds(one, operator, other);

    notes.push({
      line: compared.line,
      event,
      text: `${show(left)} ${operator} ${show(right)} is ${isTrue}`,
      subject: `comparison ${site}`,
      isTrue,
    });
  }

  return notes;
};

const returnTypeOf = ({ lines, detail }: FunctionSource): string => lines[detail.line - 2] ?? '';

/** What a call gave back, such as `returns 43`; undefined if it gave nothing back, or an address. */
export const returnNote = (
  atlas: Atlas.Atlas,
  trace: Trace.Trace,
  source: FunctionSource,
  frame: number
): string | undefined => {
  const end = trace.frames.end[frame] ?? 0;
  const site = trace.words[trace.offsets[end] ?? 0] ?? 0;

  // WARNING: an error can end a call at an event of the function that caught it.
  if (atlas.functionOfSite[site] !== source.functionIndex) return undefined;

  const value = Explain.valueAt(atlas, trace, end);

  if (value === undefined || /\bDatum\b/u.test(returnTypeOf(source))) return undefined;

  return value._tag === 'Pointer' && value.value !== 0
    ? undefined
    : `returns ${/\bOid\b/u.test(returnTypeOf(source)) ? String(value.value) : formatValue(value)}`;
};
