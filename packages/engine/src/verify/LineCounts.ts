import * as Schema from 'effect/Schema';

/** What gcov counted for each query: for each file, pairs of line number and hits. */
export const LineCounts = Schema.Array(
  Schema.Struct({
    sql: Schema.String,
    files: Schema.Record(Schema.String, Schema.Array(Schema.Int)),
  })
);

export type LineCounts = typeof LineCounts.Type;
