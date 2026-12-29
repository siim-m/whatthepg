import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import * as Recording from '#lib/run/Recording.ts';
import * as Run from '#lib/run/Run.ts';
import type { FunctionSource } from './AtlasFiles.ts';

const parse = <S extends Schema.Top & { readonly DecodingServices: never }>(
  json: Uint8Array,
  schema: S
): S['Type'] => Schema.decodeSync(Schema.fromJsonString(schema))(new TextDecoder().decode(json));

/** What Lab downloads in a browser, read from disk while the site is built. */
export const openSavedFiles = (folder = 'static') => {
  const unpack = (path: string): Uint8Array<ArrayBuffer> =>
    new Uint8Array(gunzipSync(readFileSync(`${folder}/${path}.gz`)));

  const index = parse(unpack('atlas/index.json'), Atlas.Index);
  const atlas = Atlas.make(index);
  const recordings = new Map<string, ReadonlyArray<Run.Run>>();

  return {
    atlas,
    recording: async (key: string): Promise<ReadonlyArray<Run.Run>> => {
      const runs =
        recordings.get(key) ??
        Recording.decode(unpack(`recordings/${key}.bin`)).map((parts) => Run.make(atlas, parts));

      recordings.set(key, runs);

      return runs;
    },
    functionSource: async (functionIndex: number): Promise<FunctionSource> => {
      const file = index.fileOf[functionIndex];

      const { path, isGenerated, functions } = parse(
        unpack(`atlas/files/${file}.json`),
        Atlas.FileDetail
      );

      const detail = functions.find(
        ({ line, name }) =>
          line === index.lines[functionIndex] && name === index.names[functionIndex]
      );

      if (detail === undefined) throw new Error(`The atlas has no function ${functionIndex}`);

      return {
        functionIndex,
        path,
        isGenerated,
        detail,
        lines: new TextDecoder('latin1').decode(unpack(`atlas/source/${file}.txt`)).split('\n'),
      };
    },
  };
};
