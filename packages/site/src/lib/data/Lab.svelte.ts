import type * as Atlas from '@wyq/trace/Atlas';
import * as Effect from 'effect/Effect';
import * as ManagedRuntime from 'effect/ManagedRuntime';
import * as Schema from 'effect/Schema';
import * as Stream from 'effect/Stream';
import { createContext } from 'svelte';
import { Engine, layer as engineLayer } from '#lib/engine/Engine.ts';
import type { Status } from '#lib/engine/EngineRpc.ts';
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

const wordsOf = (bytes: Uint8Array): Uint32Array =>
  new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);

/** Runs queries for the figures: in this browser, or from what was recorded when the site was built. */
export class Lab implements Runner {
  engine: EngineState = $state.raw({ _tag: 'Asleep' });

  readonly #atlasRuntime = ManagedRuntime.make(atlasLayer);

  readonly #engineRuntime = ManagedRuntime.make(engineLayer);

  readonly #recordings = new Map<string, Promise<ReadonlyArray<Run.Run>>>();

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
            this.engine = { _tag: 'Failed', reason: 'This browser could not start it' };
          })
        )
      )
    );
  };

  readonly run = async (
    session: Session,
    sql: string,
    options: RunOptions = { isRecorded: true }
  ): Promise<Run.Run> => {
    const atlas = await this.atlas();

    const raw = await this.#engineRuntime.runPromise(
      Engine.use((engine) => engine.Run({ session, sql, isRecorded: options.isRecorded }))
    );

    return Run.make(atlas, {
      sql,
      milliseconds: raw.milliseconds,
      isLive: true,
      plans: raw.plans,
      reply: raw.reply,
      words: wordsOf(raw.words),
      counts: wordsOf(raw.counts),
      boot: raw.boot,
    });
  };

  /** Ends a figure's server, so that its next query starts from the shop as it was. */
  readonly reset = (session: Session): Promise<void> =>
    this.#engineRuntime.runPromise(Engine.use((engine) => engine.Close({ name: session.name })));

  readonly recording = (name: string): Promise<ReadonlyArray<Run.Run>> => {
    const known = this.#recordings.get(name);

    if (known !== undefined) return known;

    const loading = Promise.all([
      this.atlas(),
      Effect.runPromise(download(`recordings/${name}.bin.gz`)),
    ]).then(([atlas, bytes]) => Recording.decode(bytes).map((parts) => Run.make(atlas, parts)));

    this.#recordings.set(name, loading);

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

  readonly dispose = (): void => {
    void this.#engineRuntime.dispose();
    void this.#atlasRuntime.dispose();
  };
}

export const [getLab, setLab] = createContext<Lab>();
