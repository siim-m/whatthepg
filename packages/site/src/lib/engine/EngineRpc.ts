import { Rpc, RpcGroup } from 'effect/rpc';
import * as Schema from 'effect/Schema';
import * as Transferable from 'effect/workers/Transferable';
import { Session } from '#lib/run/Session.ts';

export const Status = Schema.TaggedUnion({
  Downloading: { received: Schema.Finite, total: Schema.Finite },
  Ready: {},
  Failed: { reason: Schema.String },
});

export type Status = typeof Status.Type;

export class EngineFailed extends Schema.TaggedError<
  EngineFailed,
  { readonly brand: unique symbol }
>()('EngineFailed', { reason: Schema.String }) {
  override get message(): string {
    return `Postgres crashed in this tab (${this.reason.replace(/\.$/u, '')}). The next query starts a new one.`;
  }
}

/** One statement of a script. */
export const Statement = Schema.Struct({
  sql: Schema.String,
  /** Whether running it again changes nothing and gives the same, so that it can warm caches up. */
  isRepeatable: Schema.Boolean,
});

export type Statement = typeof Statement.Type;

/** What one message to the server gave back; the trace is empty unless it was recorded. */
export const RawRun = Schema.Struct({
  milliseconds: Schema.Finite,
  plans: Schema.Array(Schema.String),
  reply: Transferable.Uint8Array,
  words: Transferable.Uint8Array,
  counts: Transferable.Uint8Array,
  /** Whether the server is as it was, so that nothing is lost if it has to start over. */
  changedNothing: Schema.Boolean,
});

export type RawRun = typeof RawRun.Type;

export const EngineRpcs = RpcGroup.make(
  Rpc.make('Watch', { success: Status, stream: true }),
  Rpc.make('Run', {
    payload: {
      session: Session,
      sql: Schema.String,
      isRecorded: Schema.Boolean,
      /** How often to run it first, for warm caches. */
      warmUps: Schema.Int,
    },
    success: RawRun,
    error: EngineFailed,
  }),
  Rpc.make('Split', {
    payload: { session: Session, script: Schema.String },
    success: Schema.Array(Statement),
    error: EngineFailed,
  }),
  Rpc.make('Close', { payload: { name: Schema.String } })
);
