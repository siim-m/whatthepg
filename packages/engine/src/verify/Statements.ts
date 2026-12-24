import * as Schema from 'effect/Schema';
import { outputRoot } from '../build/Paths.ts';

/** Every statement that ran to make the page's figures, one list for each server they ran in. */
export const Sessions = Schema.Array(
  Schema.Struct({
    name: Schema.String,
    statements: Schema.Array(
      Schema.Struct({
        sql: Schema.String,
        reply: Schema.Uint8ArrayFromBase64,
        plans: Schema.Array(Schema.String),
      })
    ),
  })
);

export type Sessions = typeof Sessions.Type;

export const sessionsFile = `${outputRoot}/statements.json`;

/** How a server compiled by GCC answered the same statements. */
export const Replay = Schema.Struct({
  statements: Schema.Int,
  /** Statements that got the same reply, byte for byte. */
  sameReplies: Schema.Int,
  plans: Schema.Int,
  /** Plans that are the same in all but the memory that hash tables took. */
  samePlans: Schema.Int,
});

export type Replay = typeof Replay.Type;
