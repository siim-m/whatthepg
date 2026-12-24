import * as Schema from 'effect/Schema';

/** A server of its own for one figure: its data starts as the shop plus what `setup` does to it. */
export const Session = Schema.Struct({
  name: Schema.String,
  setup: Schema.Array(Schema.String),
});

export type Session = typeof Session.Type;
