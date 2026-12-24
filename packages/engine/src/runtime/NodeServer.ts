import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as Atlas from '@wyq/trace/Atlas';
import * as Schema from 'effect/Schema';
import { outputRoot } from '../build/Paths.ts';
import { loadModule } from './LoadModule.ts';
import * as Postgres from './Postgres.ts';
import * as Tar from './Tar.ts';

const unzip = (path: string): Uint8Array => gunzipSync(readFileSync(`${outputRoot}/${path}.gz`));

/** Starts the built server under Node.js on a fresh copy of the shop. */
export const boot = async (onLog?: (line: string) => void): Promise<Postgres.Postgres> =>
  Postgres.boot(
    await loadModule(`${outputRoot}/postgres.mjs`),
    Tar.read(unzip('shop.tar')),
    onLog === undefined ? {} : { onLog }
  );

/** The built atlas, reading one file's details at a time. */
export const openAtlas = () => {
  const readText = (path: string): string => Buffer.from(unzip(`atlas/${path}`)).toString('latin1');

  const atlas = Atlas.make(
    Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(readText('index.json'))
  );

  const details = new Map<number, Atlas.FileDetail>();
  const sources = new Map<number, ReadonlyArray<string>>();

  const fileDetail = (file: number): Atlas.FileDetail => {
    const known = details.get(file);

    if (known !== undefined) return known;

    const detail = Schema.decodeSync(Schema.fromJsonString(Atlas.FileDetail))(
      readText(`files/${file}.json`)
    );

    details.set(file, detail);

    return detail;
  };

  return {
    atlas,
    detailOf: (functionIndex: number): Atlas.FunctionDetail | undefined =>
      fileDetail(atlas.index.fileOf[functionIndex] ?? 0).functions.find(
        ({ line, name }) =>
          line === atlas.index.lines[functionIndex] && name === atlas.index.names[functionIndex]
      ),
    sourceOf: (functionIndex: number): ReadonlyArray<string> => {
      const file = atlas.index.fileOf[functionIndex] ?? 0;
      const lines = sources.get(file) ?? readText(`source/${file}.txt`).split('\n');

      sources.set(file, lines);

      return lines;
    },
  };
};
