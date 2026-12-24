import createModule from '@wyq/engine/postgres.mjs';
import * as Archive from '@wyq/engine/runtime/Archive';
import * as Postgres from '@wyq/engine/runtime/Postgres';
import * as Wire from '@wyq/trace/Wire';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Schema from 'effect/Schema';
import type * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { download } from '#lib/data/Download.ts';
import type { Session } from '#lib/run/Session.ts';
import { EngineFailed, type RawRun, type Statement, Status } from './EngineRpc.ts';

/** SYNC: packages/site/scripts/Assets.ts puts these files there and writes their sizes. */
const files = {
  code: 'engine/postgres.wasm.gz',
  shop: 'engine/shop.tar.gz',
  sizes: 'engine/sizes.json',
};

const Sizes = Schema.Struct({ code: Schema.Int, shop: Schema.Int });

// WARNING: each server takes some 130 MB, so the one that has waited longest makes room for the next.
const maxServers = 3;

const reportEvery = 200_000;

const queryCanceled = '57014';

// SYNC: Postgres ends every reply with ReadyForQuery, whose last byte is I, T or E for the state of the transaction.
const inFailedTransaction = 'E'.charCodeAt(0);

export class Servers extends Context.Service<
  Servers,
  {
    readonly status: Stream.Stream<Status>;
    readonly run: (
      session: Session,
      sql: string,
      isRecorded: boolean,
      warmUps: number
    ) => Effect.Effect<RawRun, EngineFailed>;
    readonly split: (
      session: Session,
      script: string
    ) => Effect.Effect<ReadonlyArray<Statement>, EngineFailed>;
    readonly close: (name: string) => Effect.Effect<void>;
  }
>()('@wyq/site/lib/engine/Servers') {}

const copyBytes = (words: Uint32Array): Uint8Array<ArrayBuffer> =>
  new Uint8Array(new Uint8Array(words.buffer, words.byteOffset, words.byteLength));

const reasonOf = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

const make = Effect.gen(function* () {
  const status = yield* SubscriptionRef.make<Status>(
    Status.cases.Downloading.make({ received: 0, total: 0 })
  );

  const root = new URL(self.name);

  const load = Effect.gen(function* () {
    const sizes = yield* Effect.tryPromise(async () =>
      (await fetch(new URL(files.sizes, root))).text()
    ).pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(Sizes))));

    const total = sizes.code + sizes.shop;
    let received = 0;
    let reported = 0;
    const context = yield* Effect.context();

    const onBytes = (count: number): void => {
      received += count;

      if (received - reported < reportEvery) return;

      reported = received;
      Effect.runForkWith(context)(
        SubscriptionRef.set(status, Status.cases.Downloading.make({ received, total }))
      );
    };

    const [code, shop] = yield* Effect.all(
      [
        download(new URL(files.code, root).href, onBytes),
        download(new URL(files.shop, root).href, onBytes),
      ],
      { concurrency: 'unbounded' }
    );

    const module = yield* Effect.tryPromise(() => WebAssembly.compile(code));
    const shopFiles = yield* Archive.read(shop);

    yield* SubscriptionRef.set(status, Status.cases.Ready.make({}));

    return { module, shopFiles };
  }).pipe(
    Effect.mapError((error) =>
      EngineFailed.make({ reason: reasonOf('cause' in error ? error.cause : error) })
    ),
    Effect.tapError(({ reason }) =>
      SubscriptionRef.set(status, Status.cases.Failed.make({ reason }))
    )
  );

  const loaded = yield* Effect.cached(load);
  const servers = new Map<string, Postgres.Postgres>();
  const refusing = new Set<string>();

  // WARNING: a server that an error of the browser's came out of is in no state to go on.
  const attempt = <A>(name: string, use: () => A): Effect.Effect<A, EngineFailed> =>
    Effect.try({
      try: use,
      catch: (cause) => {
        servers.delete(name);

        return EngineFailed.make({ reason: reasonOf(cause) });
      },
    });

  const open = Effect.fnUntraced(function* ({ name, setup }: Session) {
    const running = servers.get(name);

    if (running !== undefined) {
      servers.delete(name);
      servers.set(name, running);

      return running;
    }

    const { module, shopFiles } = yield* loaded;

    for (const waiting of [...servers.keys()].slice(
      0,
      Math.max(0, servers.size - maxServers + 1)
    )) {
      servers.delete(waiting);
    }

    const postgres = yield* Effect.tryPromise({
      try: () =>
        Postgres.boot(createModule, shopFiles, {
          instantiateWasm: (imports, receive) => {
            receive(new WebAssembly.Instance(module, imports), module);

            return {};
          },
        }),
      catch: (cause) => EngineFailed.make({ reason: reasonOf(cause) }),
    });

    servers.set(name, postgres);
    refusing.delete(name);
    yield* attempt(name, () => {
      for (const sql of setup) postgres.run(sql);
    });

    return postgres;
  });

  const record = Effect.fnUntraced(function* (
    session: Session,
    sql: string,
    isRecorded: boolean,
    warmUps: number
  ) {
    let server = yield* open(session);

    for (let time = 0; time < warmUps && !refusing.has(session.name); time += 1) {
      const warmUp = yield* attempt(session.name, () => server.run(sql));
      const error = Wire.errorOf(warmUp.reply);

      if (error === undefined) continue;

      if (error.code === queryCanceled) return warmUp;

      // WARNING: an error can leave a transaction that refuses the next try, so that starts on a new server.
      servers.delete(session.name);
      server = yield* open(session);
      break;
    }

    const result = yield* attempt(session.name, () => server.run(sql, { recorded: isRecorded }));

    if (result.reply.at(-1) === inFailedTransaction) refusing.add(session.name);
    else refusing.delete(session.name);

    return result;
  });

  yield* Effect.forkScoped(Effect.ignore(loaded));

  return Servers.of({
    status: SubscriptionRef.changes(status),
    close: (name) => Effect.sync(() => servers.delete(name)),
    split: Effect.fn('Servers.split')(function* (session, script) {
      const server = yield* open(session);

      return yield* attempt(session.name, () => server.split(script));
    }),
    run: Effect.fn('Servers.run')(function* (session, sql, isRecorded, warmUps) {
      const server = yield* open(session);

      const statements = yield* attempt(session.name, () => server.split(sql));

      const { words, counts, reply, plans, milliseconds } = yield* record(
        session,
        sql,
        isRecorded,
        warmUps
      );

      return {
        milliseconds,
        plans,
        changedNothing: statements.every(({ isRepeatable }) => isRepeatable),
        reply: new Uint8Array(reply),
        words: copyBytes(words),
        counts: copyBytes(counts),
      };
    }),
  });
});

export const layer = Layer.effect(Servers, make);
