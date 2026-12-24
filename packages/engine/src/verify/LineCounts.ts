import * as Schema from 'effect/Schema';

/** What gcov counted for each query: for each file, pairs of line number and hits. */
export const LineCounts = Schema.Array(
  Schema.Struct({
    sql: Schema.String,
    files: Schema.Record(Schema.String, Schema.Array(Schema.Int)),
  })
);

export type LineCounts = typeof LineCounts.Type;

/** How the browser build's counts compare with gcov's, for each query. */
export const Check = Schema.Array(
  Schema.Struct({
    sql: Schema.String,
    lines: Schema.Int,
    /** Lines where both agree on whether they ran. */
    agreed: Schema.Int,
    ran: Schema.Int,
    /** Lines that ran, with the same count in both. */
    sameCount: Schema.Int,
  })
);

export type Check = typeof Check.Type;
