import * as Schema from 'effect/Schema';

/** What one C file contributes to the build, as InstrumentUnit.ts leaves it on disk. */
export const ValueSite = Schema.Struct({
  site: Schema.Int,
  name: Schema.String,
  type: Schema.String,
  enumName: Schema.optional(Schema.String),
  line: Schema.Int,
  column: Schema.Int,
  isParameter: Schema.Boolean,
});

export const ComparisonSite = Schema.Struct({
  site: Schema.Int,
  line: Schema.Int,
  column: Schema.Int,
});

const Position = Schema.Struct({ line: Schema.Int, column: Schema.Int });

const Count = Schema.Array(Schema.Int);

const Region = Schema.Struct({
  kind: Schema.Literals(['Code', 'Gap', 'Skipped', 'Expansion']),
  start: Position,
  end: Position,
  count: Count,
  expandedFile: Schema.optional(Schema.Int),
});

const Branch = Schema.Struct({
  start: Position,
  end: Position,
  whenTrue: Count,
  whenFalse: Count,
});

export const InstrumentedFunction = Schema.Struct({
  name: Schema.String,
  file: Schema.String,
  line: Schema.Int,
  coverage: Schema.Struct({
    files: Schema.Array(
      Schema.Struct({ regions: Schema.Array(Region), branches: Schema.Array(Branch) })
    ),
    mainFile: Schema.Int,
  }),
  siteKinds: Schema.String,
  values: Schema.Array(ValueSite),
  comparisons: Schema.Array(ComparisonSite),
});

export type InstrumentedFunction = typeof InstrumentedFunction.Type;

export const Unit = Schema.Struct({
  siteCount: Schema.Int,
  functions: Schema.Array(InstrumentedFunction),
  enums: Schema.Record(Schema.String, Schema.Array(Schema.Tuple([Schema.Int, Schema.String]))),
  /** Functions that SQL can call by name, for the module table. */
  sqlFunctions: Schema.Array(Schema.String),
});

export type Unit = typeof Unit.Type;

/** SYNC: WTPG_FIRST_SITE in c/trace.h; the recorder's own events have the numbers before it. */
export const firstSite = 16;

/** Where the numbers of one unit's sites start, once every unit in the server has its own range. */
export interface NumberedUnit {
  readonly name: string;
  readonly base: number;
}
