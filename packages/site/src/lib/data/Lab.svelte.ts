import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Effect from 'effect/Effect';
import * as ManagedRuntime from 'effect/ManagedRuntime';
import * as Schema from 'effect/Schema';
import * as Stream from 'effect/Stream';
import { createContext } from 'svelte';
import { Engine, layer as engineLayer } from '#lib/engine/Engine.ts';
import type { Statement, Status } from '#lib/engine/EngineRpc.ts';
import * as Recording from '#lib/run/Recording.ts';
import * as Run from '#lib/run/Run.ts';
import type { Runner, RunOptions } from '#lib/run/Runner.ts';
import type { Session } from '#lib/run/Session.ts';
import {
  AtlasFiles,
  layer as atlasLayer,
  type FunctionSource,
  type MapData,
} from './AtlasFiles.ts';
import { download } from './Download.ts';

export type EngineState = Status | { readonly _tag: 'Asleep' };

export class Stopped extends Error {
  override readonly message = 'You stopped this query.';
}

const wordsOf = (bytes: Uint8Array): Uint32Array =>
  new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);

/** Runs queries for the figures: in this browser, or from what was recorded when the site was built. */
export class Lab implements Runner {
  engine: EngineState = $state.raw({ _tag: 'Asleep' });

  /** How much of the map's files has arrived. */
  mapBytes = $state(0);

  readonly #atlasRuntime = ManagedRuntime.make(
    atlasLayer((count) => {
      this.mapBytes += count;
    })
  );

  readonly #recordings = new Map<string, Promise<ReadonlyArray<Run.Run>>>();

  readonly #statementsToRepeat = new Map<string, Array<string>>();

  #worker: Worker | undefined;

  #stopWaiting: AbortController = new AbortController();

  #engineRuntime = this.#makeEngine();

  readonly atlas = (): Promise<Atlas.Atlas> =>
    this.#atlasRuntime.runPromise(AtlasFiles.use((files) => files.atlas));

  readonly map = (): Promise<MapData> =>
    this.#atlasRuntime.runPromise(AtlasFiles.use((files) => files.map));

  readonly functionSource = (functionIndex: number): Promise<FunctionSource> =>
    this.#atlasRuntime.runPromise(AtlasFiles.use((files) => files.functionSource(functionIndex)));

  /** Starts downloading Postgres, once. */
  readonly wake = (): void => {
    if (this.engine._tag !== 'Asleep') return;

    this.engine = { _tag: 'Downloading', received: 0, total: 0 };
    this.#engineRuntime.runFork(
      Engine.use((engine) =>
        engine.Watch().pipe(
          Stream.runForEach((status) =>
            Effect.sync(() => {
              this.engine = status;
            })
          )
        )
      ).pipe(
        Effect.catchCause(() =>
          Effect.sync(() => {
            this.engine = {
              _tag: 'Failed',
              reason: 'This browser could not start Postgres.',
              canRetry: true,
            };
          })
        )
      )
    );
  };

  readonly run = async (
    session: Session,
    sql: string,
    { isRecorded = true, warmUps = 0 }: RunOptions = {}
  ): Promise<Run.Run> => {
    const atlas = await this.atlas();
    const earlier = this.#statementsToRepeat.get(session.name) ?? [];

    const raw = await this.#ask((engine) =>
      engine.Run({
        session: this.#withChanges(session),
        sql,
        isRecorded,
        warmUps,
      })
    );

    const run = Run.make(atlas, {
      sql,
      milliseconds: raw.milliseconds,
      isLive: true,
      plans: raw.plans,
      reply: raw.reply,
      words: wordsOf(raw.words),
      counts: wordsOf(raw.counts),
    });

    const matters = session.remembersReads === true || !raw.changedNothing;

    if (matters && run.reply.error === undefined) {
      this.#statementsToRepeat.set(session.name, [...earlier, sql]);
    }

    return run;
  };

  /** Takes a script apart as Postgres' own parser does. */
  readonly split = (session: Session, script: string): Promise<ReadonlyArray<Statement>> =>
    this.#ask((engine) => engine.Split({ session: this.#withChanges(session), script }));

  /** Ends a figure's server, so that its next query starts from the shop as it was. */
  readonly reset = (session: Session): Promise<void> => {
    this.#statementsToRepeat.delete(session.name);

    return this.#ask((engine) => engine.Close({ name: session.name }));
  };

  /** Ends whatever Postgres is doing. The servers start again when they are needed, as they were before. */
  readonly stop = (): void => {
    this.#stopWaiting.abort(new Stopped());
    this.tryAgain();
  };

  /** Starts Postgres over, such as after a download that failed. */
  readonly tryAgain = (): void => {
    const runtime = this.#engineRuntime;

    this.#worker?.terminate();
    this.#stopWaiting = new AbortController();
    this.#engineRuntime = this.#makeEngine();
    this.engine = { _tag: 'Asleep' };
    this.wake();
    void runtime.dispose();
  };

  readonly recording = (name: string): Promise<ReadonlyArray<Run.Run>> => {
    const known = this.#recordings.get(name);

    if (known !== undefined) return known;

    const loading = Promise.all([
      this.atlas(),
      Effect.runPromise(download(`recordings/${name}.bin.gz`)),
    ]).then(([atlas, bytes]) => Recording.decode(bytes).map((parts) => Run.make(atlas, parts)));

    this.#recordings.set(name, loading);
    loading.catch(() => this.#recordings.delete(name));

    return loading;
  };

  /** What an experiment measured when the site was built. */
  readonly facts = async <S extends Schema.Top & { readonly DecodingServices: never }>(
    name: string,
    schema: S
  ): Promise<S['Type']> => {
    const bytes = await Effect.runPromise(download(`recordings/${name}.json.gz`));

    return Schema.decodeSync(Schema.fromJsonString(schema))(new TextDecoder().decode(bytes));
  };

  // WARNING: any question can be the first one to a server that starts over, so each has to bring what was changed before.
  readonly #withChanges = (session: Session): Session => ({
    ...session,
    setup: [...session.setup, ...(this.#statementsToRepeat.get(session.name) ?? [])],
  });

  readonly #ask = async <A, E>(
    question: (engine: Engine['Service']) => Effect.Effect<A, E>
  ): Promise<A> => {
    const { signal } = this.#stopWaiting;
    const answered = new AbortController();

    const stopped = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {
        once: true,
        signal: answered.signal,
      });
    });

    try {
      return await Promise.race([this.#engineRuntime.runPromise(Engine.use(question)), stopped]);
    } finally {
      answered.abort();
    }
  };

  #makeEngine() {
    return ManagedRuntime.make(
      engineLayer((worker) => {
        this.#worker = worker;
      })
    );
  }

  readonly dispose = (): void => {
    void this.#engineRuntime.dispose();
    void this.#atlasRuntime.dispose();
  };
}

export const [getLab, setLab] = createContext<Lab>();
