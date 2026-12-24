import createModule from '@wyq/engine/postgres.mjs';
import * as Postgres from '@wyq/engine/runtime/Postgres';
import * as Tar from '@wyq/engine/runtime/Tar';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Schema from 'effect/Schema';
import type * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { download } from '#lib/data/Download.ts';
import type { Session } from '#lib/run/Session.ts';
import { EngineFailed, type RawRun, Status } from './EngineRpc.ts';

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

interface Server {
  readonly postgres: Postgres.Postgres;
  readonly boot: number;
}

export class Servers extends Context.Service<
  Servers,
  {
    readonly status: Stream.Stream<Status>;
    readonly run: (
      session: Session,
      sql: string,
      isRecorded: boolean
    ) => Effect.Effect<RawRun, EngineFailed>;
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

    yield* SubscriptionRef.set(status, Status.cases.Ready.make({}));

    return { module, shop };
  }).pipe(
    Effect.mapError((error) =>
      EngineFailed.make({ reason: reasonOf('cause' in error ? error.cause : error) })
    ),
    Effect.tapError(({ reason }) =>
      SubscriptionRef.set(status, Status.cases.Failed.make({ reason }))
    )
  );

  const loaded = yield* Effect.cached(load);
  const servers = new Map<string, Server>();
  let boots = 0;

  const open = Effect.fnUntraced(function* (session: Session) {
    const running = servers.get(session.name);

    if (running !== undefined) {
      servers.delete(session.name);
      servers.set(session.name, running);

      return running;
    }

    const { module, shop } = yield* loaded;

    for (const name of [...servers.keys()].slice(0, Math.max(0, servers.size - maxServers + 1))) {
      servers.delete(name);
    }

    const postgres = yield* Effect.tryPromise({
      try: () =>
        Postgres.boot(createModule, Tar.read(shop), {
          instantiateWasm: (imports, receive) => {
            receive(new WebAssembly.Instance(module, imports), module);

            return {};
          },
        }),
      catch: (cause) => EngineFailed.make({ reason: reasonOf(cause) }),
    });

    for (const sql of session.setup) postgres.run(sql);

    boots += 1;
    const server = { postgres, boot: boots };

    servers.set(session.name, server);

    return server;
  });

  yield* Effect.forkScoped(Effect.ignore(loaded));

  return Servers.of({
    status: SubscriptionRef.changes(status),
    close: (name) => Effect.sync(() => servers.delete(name)),
    run: Effect.fn('Servers.run')(function* (session, sql, isRecorded) {
      const server = yield* open(session);

      return yield* Effect.try({
        try: () => {
          const { words, counts, reply, plans, milliseconds } = server.postgres.run(sql, {
            recorded: isRecorded,
          });

          return {
            milliseconds,
            plans,
            boot: server.boot,
            reply: new Uint8Array(reply),
            words: copyBytes(words),
            counts: copyBytes(counts),
          };
        },
        catch: (cause) => {
          servers.delete(session.name);

          return EngineFailed.make({ reason: reasonOf(cause) });
        },
      });
    }),
  });
});

export const layer = Layer.effect(Servers, make);
