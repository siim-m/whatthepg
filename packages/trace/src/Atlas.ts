import * as Schema from 'effect/Schema';
import * as Site from './Site.ts';

/** What the browser needs before it can read any trace: every instrumented function, in site order. */
export const Index = Schema.Struct({
  postgres: Schema.String,
  /** The site of the first function; each next function starts where the last one's sites end. */
  firstSite: Schema.Int,
  files: Schema.Array(Schema.Struct({ path: Schema.String, lines: Schema.Int })),
  names: Schema.Array(Schema.String),
  /** For each function, its index in `files`. */
  fileOf: Schema.Array(Schema.Int),
  lines: Schema.Array(Schema.Int),
  ends: Schema.Array(Schema.Int),
  /** For each function, the `Site.KindCode` of each of its sites. */
  kinds: Schema.Array(Schema.String),
  /** Values of C enums, by enum name. */
  enums: Schema.Record(Schema.String, Schema.Record(Schema.String, Schema.String)),
});

export type Index = typeof Index.Type;

/** `kind, start line, start column, end line, end column, count` */
export const RegionRow = Schema.Tuple([
  Schema.Literals(['Code', 'Gap', 'Skipped']),
  Schema.Int,
  Schema.Int,
  Schema.Int,
  Schema.Int,
  Schema.Array(Schema.Int),
]);

/** `start line, start column, end line, end column, when true, when false, is inside a macro` */
export const BranchRow = Schema.Tuple([
  Schema.Int,
  Schema.Int,
  Schema.Int,
  Schema.Int,
  Schema.Array(Schema.Int),
  Schema.Array(Schema.Int),
  Schema.Boolean,
]);

export const ValueDetail = Schema.Struct({
  site: Schema.Int,
  name: Schema.String,
  type: Schema.String,
  enumName: Schema.optional(Schema.String),
  line: Schema.Int,
  column: Schema.Int,
  isParameter: Schema.Boolean,
});

export type ValueDetail = typeof ValueDetail.Type;

export const ComparisonDetail = Schema.Struct({
  site: Schema.Int,
  line: Schema.Int,
  column: Schema.Int,
  isSigned: Schema.Boolean,
});

export type ComparisonDetail = typeof ComparisonDetail.Type;

export const FunctionDetail = Schema.Struct({
  name: Schema.String,
  line: Schema.Int,
  end: Schema.Int,
  returnType: Schema.String,
  returnEnum: Schema.optional(Schema.String),
  regions: Schema.Array(RegionRow),
  branches: Schema.Array(BranchRow),
  values: Schema.Array(ValueDetail),
  comparisons: Schema.Array(ComparisonDetail),
});

export type FunctionDetail = typeof FunctionDetail.Type;

/** What the browser fetches when it opens one source file. */
export const FileDetail = Schema.Struct({
  path: Schema.String,
  /** Whether Postgres' build makes the file, so that its repository doesn't have it. */
  isGenerated: Schema.Boolean,
  functions: Schema.Array(FunctionDetail),
});

export type FileDetail = typeof FileDetail.Type;

/** Lookup tables made from an `Index`, one entry per site or per function. */
export interface Atlas {
  readonly index: Index;
  readonly siteCount: number;
  readonly functionCount: number;
  /** The function each site belongs to. */
  readonly functionOfSite: Uint32Array;
  /** How many words follow each site's event in the log. */
  readonly wordsOfSite: Uint8Array;
  readonly roleOfSite: Uint8Array;
  /** The first site of each function, which its calls report. */
  readonly baseOfFunction: Uint32Array;
}

export const roles = { Enter: 0, Region: 1, Exit: 2, Value: 3, Comparison: 4 } as const;

const isKindCode = (code: string): code is Site.KindCode => code in Site.kinds;

export const make = (index: Index): Atlas => {
  const functionCount = index.names.length;
  const siteCount = index.kinds.reduce((total, kinds) => total + kinds.length, index.firstSite);
  const functionOfSite = new Uint32Array(siteCount);
  const wordsOfSite = new Uint8Array(siteCount);
  const roleOfSite = new Uint8Array(siteCount);
  const baseOfFunction = new Uint32Array(functionCount);
  let site = index.firstSite;

  for (const [functionIndex, kinds] of index.kinds.entries()) {
    baseOfFunction[functionIndex] = site;

    for (const code of kinds) {
      if (!isKindCode(code)) throw new Error(`Unknown site kind ${code}`);

      functionOfSite[site] = functionIndex;
      wordsOfSite[site] = Site.kinds[code].words;
      roleOfSite[site] = roles[Site.kinds[code].role];
      site += 1;
    }
  }

  return {
    index,
    siteCount,
    functionCount,
    functionOfSite,
    wordsOfSite,
    roleOfSite,
    baseOfFunction,
  };
};

export const pathOf = (atlas: Atlas, functionIndex: number): string =>
  atlas.index.files[atlas.index.fileOf[functionIndex] ?? -1]?.path ?? '';

export const nameOf = (atlas: Atlas, functionIndex: number): string =>
  atlas.index.names[functionIndex] ?? '';
