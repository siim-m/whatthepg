import createModule from '@wyq/engine/postgres.mjs';
import * as Archive from '@wyq/engine/runtime/Archive';
import * as Postgres from '@wyq/engine/runtime/Postgres';
import * as Wire from '@wyq/trace/Wire';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Schedule from 'effect/Schedule';
import * as Schema from 'effect/Schema';
import type * as Stream from 'effect/Stream';
import * as SubscriptionRef from 'effect/SubscriptionRef';
import { download, DownloadFailed } from '#lib/data/Download.ts';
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

// WARNING: phones end a tab that takes more than about a gigabyte, and a server never gives back what a query took.
const maxMemory = 512 * 1024 * 1024;

const worthStartingOver = 1.25;

const reportEvery = 200_000;

// SYNC: these are a query that ran into `statement_timeout`, and one that c/driver.c stops for sending too much.
const outOfPatience = new Set(['57014', '54000']);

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

interface Running {
  readonly postgres: Postgres.Postgres;
  readonly memoryAtStart: number;
}

const reasonOf = (cause: unknown): string =>
  (cause instanceof Error ? cause.message : String(cause)).replace(/\.$/u, '');

/** SYNC: Emscripten throws an object with this name when the program exits, as Postgres does after a FATAL error. */
const isExit = Schema.is(Schema.Struct({ name: Schema.Literal('ExitStatus') }));

const crashed = (cause: unknown): EngineFailed =>
  EngineFailed.make({
    message: isExit(cause)
      ? 'Postgres ended this session. The next query starts a new one.'
      : `Postgres crashed in this tab (${reasonOf(cause)}). The next query starts a new one.`,
  });

const isDownloadFailure = Schema.is(DownloadFailed);

const loadFailure = (error: { readonly cause?: unknown }): string =>
  isDownloadFailure(error)
    ? 'Postgres could not be downloaded.'
    : `This browser could not start Postgres (${reasonOf(error.cause ?? error)}).`;

const patiently = { times: 3, schedule: Schedule.exponential('1 second') };

const make = Effect.gen(function* () {
  const status = yield* SubscriptionRef.make<Status>(
    Status.cases.Downloading.make({ received: 0, total: 0 })
  );

  const root = new URL(self.name);

  const load = Effect.gen(function* () {
    const sizes = yield* download(new URL(files.sizes, root).href).pipe(
      Effect.retry(patiently),
      Effect.flatMap((bytes) =>
        Effect.try({
          try: () =>
            Schema.decodeSync(Schema.fromJsonString(Sizes))(new TextDecoder().decode(bytes)),
          catch: (cause) => DownloadFailed.make({ path: files.sizes, cause }),
        })
      )
    );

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

    const fetchFile = (path: string) =>
      Effect.suspend(() => {
        let arrived = 0;

        return download(new URL(path, root).href, (count) => {
          arrived += count;
          onBytes(count);
        }).pipe(
          // WARNING: some web servers answer with a page of HTML when a file is missing.
          Effect.filterOrFail(
            (bytes) => bytes[0] !== '<'.charCodeAt(0),
            () => DownloadFailed.make({ path, cause: 'The server sent a page instead of the file' })
          ),
          Effect.tapError(() => Effect.sync(() => onBytes(-arrived)))
        );
      }).pipe(Effect.retry(patiently));

    const [code, shop] = yield* Effect.all([fetchFile(files.code), fetchFile(files.shop)], {
      concurrency: 'unbounded',
    });

    const module = yield* Effect.tryPromise(() => WebAssembly.compile(code));
    const shopFiles = yield* Archive.read(shop);

    yield* SubscriptionRef.set(status, Status.cases.Ready.make({}));

    return { module, shopFiles };
  }).pipe(
    Effect.tapError((error) =>
      SubscriptionRef.set(
        status,
        Status.cases.Failed.make({
          reason: loadFailure(error),
          canRetry: isDownloadFailure(error),
        })
      )
    ),
    Effect.mapError((error) => EngineFailed.make({ message: loadFailure(error) }))
  );

  const loaded = yield* Effect.cached(load);
  const servers = new Map<string, Running>();
  const refusing = new Set<string>();

  // WARNING: a server that an error of the browser's came out of is in no state to go on.
  const attempt = <A>(name: string, use: () => A): Effect.Effect<A, EngineFailed> =>
    Effect.try({
      try: use,
      catch: (cause) => {
        servers.delete(name);

        return crashed(cause);
      },
    });

  const open = Effect.fnUntraced(function* ({ name, setup }: Session) {
    const running = servers.get(name);

    if (running !== undefined) {
      servers.delete(name);
      servers.set(name, running);

      return running.postgres;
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
      catch: (cause) => crashed(cause),
    });

    refusing.delete(name);
    yield* attempt(name, () => {
      for (const sql of setup) postgres.run(sql);
    });
    servers.set(name, { postgres, memoryAtStart: postgres.memory() });

    return postgres;
  });

  // WARNING: the page repeats what a session has changed when its server starts over, but not that a transaction failed.
  const makeRoom = (justRan: string): void => {
    const used = servers.get(justRan);

    if (used === undefined) return;

    const memory = used.postgres.memory();

    // WARNING: a session whose own tables take this much would only grow back to it, each time after repeating everything.
    const hasGrown = memory > used.memoryAtStart * worthStartingOver;

    if (memory > maxMemory && hasGrown && !refusing.has(justRan)) servers.delete(justRan);

    const held = [...servers].map(([name, { postgres }]) => ({ name, memory: postgres.memory() }));
    let total = held.reduce((sum, server) => sum + server.memory, 0);

    for (const waiting of held
      .filter(({ name }) => name !== justRan)
      .toSorted((one, other) => other.memory - one.memory)) {
      if (total <= maxMemory) return;

      servers.delete(waiting.name);
      total -= waiting.memory;
    }
  };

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

      if (error === undefined && !warmUp.wrote) continue;

      if (error !== undefined && outOfPatience.has(error.code)) return warmUp;

      // WARNING: a function can write, and an error can leave a transaction that refuses the next try, so that starts on a new server.
      if (warmUp.wrote || warmUp.reply.at(-1) === inFailedTransaction) {
        servers.delete(session.name);
        server = yield* open(session);
      }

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

      const { words, counts, reply, plans, milliseconds, wrote } = yield* record(
        session,
        sql,
        isRecorded,
        warmUps
      );

      makeRoom(session.name);

      return {
        milliseconds,
        plans,
        changedNothing: !wrote && statements.every(({ isRepeatable }) => isRepeatable),
        reply: new Uint8Array(reply),
        words: copyBytes(words),
        counts: copyBytes(counts),
      };
    }),
  });
});

export const layer = Layer.effect(Servers, make);
