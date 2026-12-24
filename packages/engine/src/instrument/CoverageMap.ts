import { createHash } from 'node:crypto';

/**
 * A count written as a sum of region counters: `n` adds region `n`, `~n` subtracts it.
 */
export type Count = ReadonlyArray<number>;

export interface Position {
  readonly line: number;
  readonly column: number;
}

export interface Region {
  readonly kind: 'Code' | 'Gap' | 'Skipped' | 'Expansion';
  readonly start: Position;
  readonly end: Position;
  readonly count: Count;
  /** Whether the span only shows in a macro that the function uses. */
  readonly expandedFile: number | undefined;
}

export interface Branch {
  readonly start: Position;
  readonly end: Position;
  readonly whenTrue: Count;
  readonly whenFalse: Count;
}

export interface FileCoverage {
  readonly regions: ReadonlyArray<Region>;
  readonly branches: ReadonlyArray<Branch>;
}

export interface FunctionCoverage {
  readonly files: ReadonlyArray<FileCoverage>;
  /** Which of `files` holds the function itself, rather than a macro it uses. */
  readonly mainFile: number;
}

const covrecPrefix = '@__covrec_';

const counterTag = { zero: 0, reference: 1, subtract: 2, add: 3 } as const;

const expansionBit = 1 << 2;

const regionKind = { code: 0, skipped: 2, branch: 4, mcdcDecision: 5, mcdcBranch: 6 } as const;

const gapBit = 2 ** 31;

class ByteReader {
  private offset = 0;
  private readonly bytes: Uint8Array;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  uleb(): number {
    let result = 0;
    let scale = 1;

    for (;;) {
      const byte = this.bytes[this.offset];

      if (byte === undefined) throw new Error('Coverage mapping ends early');
      this.offset += 1;
      result += (byte & 0x7f) * scale;

      if ((byte & 0x80) === 0) return result;
      scale *= 128;
    }
  }
}

const hexDigit = /^[0-9A-Fa-f]{2}$/;

const quote = 0x22;

const backslash = 0x5c;

const readLlvmString = (text: string, start: number): Uint8Array => {
  const bytes: Array<number> = [];

  for (let index = start; index < text.length; index += 1) {
    const code = text.charCodeAt(index);

    if (code === quote) break;

    if (code === backslash) {
      const hex = text.slice(index + 1, index + 3);

      if (hexDigit.test(hex)) {
        bytes.push(Number.parseInt(hex, 16));
        index += 2;
        continue;
      }

      bytes.push(backslash);
      index += 1;
      continue;
    }

    bytes.push(code);
  }

  return Uint8Array.from(bytes);
};

const sumOfRegions = (
  encoded: number,
  expressions: ReadonlyArray<readonly [left: number, right: number]>
): Count => {
  const weights = new Map<number, number>();

  const visit = (counter: number, sign: 1 | -1): void => {
    const tag = counter & 3;
    const value = Math.floor(counter / 4);

    if (tag === counterTag.zero) return;

    if (tag === counterTag.reference) {
      weights.set(value, (weights.get(value) ?? 0) + sign);

      return;
    }

    const expression = expressions[value];

    if (expression === undefined) throw new Error(`Coverage mapping has no expression ${value}`);
    visit(expression[0], sign);
    visit(expression[1], tag === counterTag.add ? sign : sign === 1 ? -1 : 1);
  };

  visit(encoded, 1);

  return [...weights].flatMap(([region, weight]) =>
    Array.from({ length: Math.abs(weight) }, () => (weight > 0 ? region : ~region))
  );
};

const decodeFunction = (bytes: Uint8Array): FunctionCoverage => {
  const reader = new ByteReader(bytes);
  const fileCount = reader.uleb();

  for (let index = 0; index < fileCount; index += 1) reader.uleb();

  const expressionCount = reader.uleb();
  const expressions: Array<readonly [number, number]> = [];

  for (let index = 0; index < expressionCount; index += 1) {
    expressions.push([reader.uleb(), reader.uleb()]);
  }

  const files: Array<FileCoverage> = [];
  const expandedFiles = new Set<number>();

  for (let file = 0; file < fileCount; file += 1) {
    const regions: Array<Region> = [];
    const branches: Array<Branch> = [];
    const regionCount = reader.uleb();
    let line = 0;

    for (let index = 0; index < regionCount; index += 1) {
      const header = reader.uleb();
      const isPseudo = (header & 3) === counterTag.zero;
      const isExpansion = isPseudo && (header & expansionBit) !== 0;
      const pseudoKind = Math.floor(header / 8);
      let count = header;
      let falseCount = 0;
      let kind: Region['kind'] | 'Branch' | 'Other' = 'Code';

      if (isExpansion) kind = 'Expansion';
      else if (isPseudo) {
        if (pseudoKind === regionKind.skipped) kind = 'Skipped';
        else if (pseudoKind === regionKind.branch) {
          kind = 'Branch';
          count = reader.uleb();
          falseCount = reader.uleb();
        } else if (pseudoKind === regionKind.mcdcDecision) {
          kind = 'Other';
          reader.uleb();
          reader.uleb();
        } else if (pseudoKind === regionKind.mcdcBranch) {
          kind = 'Other';

          for (let field = 0; field < 5; field += 1) reader.uleb();
        } else if (pseudoKind !== regionKind.code) {
          throw new Error(`Unknown coverage region kind ${pseudoKind}`);
        }
      }

      line += reader.uleb();
      const startColumn = reader.uleb();
      const lineSpan = reader.uleb();
      const encodedEndColumn = reader.uleb();
      const isGap = encodedEndColumn >= gapBit;
      const start = { line, column: startColumn };

      const end = {
        line: line + lineSpan,
        column: isGap ? encodedEndColumn - gapBit : encodedEndColumn,
      };

      if (kind === 'Branch') {
        branches.push({
          start,
          end,
          whenTrue: sumOfRegions(count, expressions),
          whenFalse: sumOfRegions(falseCount, expressions),
        });
      } else if (kind !== 'Other') {
        if (isExpansion) expandedFiles.add(pseudoKind);
        regions.push({
          kind: kind === 'Code' && isGap ? 'Gap' : kind,
          start,
          end,
          count: isPseudo ? [] : sumOfRegions(count, expressions),
          expandedFile: isExpansion ? pseudoKind : undefined,
        });
      }
    }

    files.push({ regions, branches });
  }

  const mainFile = files.findIndex((_, index) => !expandedFiles.has(index));

  return { files, mainFile: mainFile === -1 ? 0 : mainFile };
};

/** The key LLVM files a function's coverage under: the low half of its name's MD5. */
export const nameKey = (profileName: string): string => {
  const digest = createHash('md5').update(profileName, 'latin1').digest();

  return digest.readBigUInt64LE(0).toString(16).toUpperCase();
};

/** Reads one `@__covrec_...` line; undefined for functions clang left out of the unit. */
export const parseRecord = (
  line: string
): { readonly key: string; readonly coverage: FunctionCoverage } | undefined => {
  if (!line.startsWith(covrecPrefix)) return undefined;
  const keyEnd = line.indexOf(' ');
  const suffixed = line.slice(covrecPrefix.length, keyEnd);
  const body = line.indexOf(' c"');

  // WARNING: clang marks functions it emitted with a trailing `u`; the others were never called.
  if (body === -1) return undefined;

  const key = suffixed.replace(/u?$/u, '').replace(/^0+/u, '');

  return { key, coverage: decodeFunction(readLlvmString(line, body + 3)) };
};
