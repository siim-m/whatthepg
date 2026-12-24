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
>()('EngineFailed', { reason: Schema.String }) {}

/** What one message to the server gave back; the trace is empty unless it was recorded. */
export const RawRun = Schema.Struct({
  milliseconds: Schema.Finite,
  plans: Schema.Array(Schema.String),
  reply: Transferable.Uint8Array,
  words: Transferable.Uint8Array,
  counts: Transferable.Uint8Array,
  /** Changes when the session had to start over, which loses prepared statements and writes. */
  boot: Schema.Int,
});

export type RawRun = typeof RawRun.Type;

export const EngineRpcs = RpcGroup.make(
  Rpc.make('Watch', { success: Status, stream: true }),
  Rpc.make('Run', {
    payload: { session: Session, sql: Schema.String, isRecorded: Schema.Boolean },
    success: RawRun,
    error: EngineFailed,
  }),
  Rpc.make('Close', { payload: { name: Schema.String } })
);
