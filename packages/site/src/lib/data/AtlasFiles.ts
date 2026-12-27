import * as Atlas from '@whatthepg/trace/Atlas';
import * as Cache from 'effect/Cache';
import * as Context from 'effect/Context';
import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import * as Exit from 'effect/Exit';
import * as Layer from 'effect/Layer';
import * as Schema from 'effect/Schema';
import * as LineCounts from '#lib/map/LineCounts.ts';
import { download, type DownloadFailed, type OnBytes } from './Download.ts';

/** One function's place in the source, with the text around it. */
export interface FunctionSource {
  readonly functionIndex: number;
  readonly path: string;
  readonly isGenerated: boolean;
  readonly detail: Atlas.FunctionDetail;
  /** Every line of the file, the first at index 0. */
  readonly lines: ReadonlyArray<string>;
}

/** The map's data: the shape of every line, and which counts light it. */
export interface MapData {
  readonly shapes: Uint8Array;
  readonly lineCounts: LineCounts.LineCounts;
}

export class AtlasFiles extends Context.Service<
  AtlasFiles,
  {
    readonly atlas: Effect.Effect<Atlas.Atlas, DownloadFailed>;
    readonly map: Effect.Effect<MapData, DownloadFailed>;
    readonly functionSource: (
      functionIndex: number
    ) => Effect.Effect<FunctionSource, DownloadFailed>;
  }
>()('@whatthepg/site/lib/data/AtlasFiles') {}

const utf8 = new TextDecoder();

// WARNING: a few of Postgres' files hold Latin-1 letters in people's names, which aren't valid UTF-8.
const latin1 = new TextDecoder('latin1');

const maxOpenFiles = 200;

const keepSuccesses = <A, E>(exit: Exit.Exit<A, E>): Duration.Input =>
  Exit.isSuccess(exit) ? Duration.infinity : Duration.zero;

const cached = Effect.fnUntraced(function* <A, E>(load: Effect.Effect<A, E>) {
  const cache = yield* Cache.makeWith(() => load, { capacity: 1, timeToLive: keepSuccesses });

  return Cache.get(cache, 'only');
});

const make = Effect.fnUntraced(function* (onMapBytes: OnBytes) {
  const atlas = yield* cached(
    download('atlas/index.json.gz', onMapBytes).pipe(
      Effect.map((bytes) =>
        Atlas.make(Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(utf8.decode(bytes)))
      )
    )
  );

  const map = yield* cached(
    Effect.all(
      {
        shapes: download('atlas/shapes.bin.gz', onMapBytes),
        lines: download('atlas/lines.bin.gz', onMapBytes),
        atlas,
      },
      { concurrency: 'unbounded' }
    ).pipe(
      Effect.map(({ shapes, lines, atlas: { functionCount } }) => ({
        shapes,
        lineCounts: LineCounts.unpack(lines, functionCount),
      }))
    )
  );

  const files = yield* Cache.makeWith(
    (file: number) =>
      Effect.all(
        {
          detail: download(`atlas/files/${file}.json.gz`),
          source: download(`atlas/source/${file}.txt.gz`),
        },
        { concurrency: 'unbounded' }
      ).pipe(
        Effect.map(({ detail, source }) => ({
          detail: Schema.decodeSync(Schema.fromJsonString(Atlas.FileDetail))(utf8.decode(detail)),
          lines: latin1.decode(source).split('\n'),
        }))
      ),
    { capacity: maxOpenFiles, timeToLive: keepSuccesses }
  );

  return AtlasFiles.of({
    atlas,
    map,
    functionSource: Effect.fn('AtlasFiles.functionSource')(function* (functionIndex) {
      const { index } = yield* atlas;
      const { detail, lines } = yield* Cache.get(files, index.fileOf[functionIndex] ?? 0);
      const [line, name] = [index.lines[functionIndex], index.names[functionIndex]];

      const found = detail.functions.find(
        (candidate) => candidate.line === line && candidate.name === name
      );

      if (found === undefined) return yield* Effect.die(`The atlas has no function ${name}`);

      return {
        functionIndex,
        path: detail.path,
        isGenerated: detail.isGenerated,
        detail: found,
        lines,
      };
    }),
  });
});

/** Reports the bytes of the map's files as they arrive. */
export const layer = (onMapBytes: OnBytes) => Layer.effect(AtlasFiles, make(onMapBytes));
