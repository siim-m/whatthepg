import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import { describe, expect, it } from 'vitest';
import * as Recording from '../run/Recording.ts';
import * as Run from '../run/Run.ts';
import * as Functions from './Functions.ts';

const files = {
  atlas: new URL('../../../static/atlas/index.json.gz', import.meta.url),
  lookup: new URL('../../../static/recordings/lookup.bin.gz', import.meta.url),
};

const unpack = (file: URL): Uint8Array<ArrayBuffer> =>
  new Uint8Array(gunzipSync(readFileSync(file)));

describe.skipIf(!Object.values(files).every((file) => existsSync(file)))('the functions', () => {
  it('that two runs called are each listed once, with all their calls', () => {
    const atlas = Atlas.make(
      Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(
        new TextDecoder().decode(unpack(files.atlas))
      )
    );

    const runs = Recording.decode(unpack(files.lookup)).map((parts) => Run.make(atlas, parts));

    const called = Functions.calledBy(
      atlas,
      runs.map(({ trace }) => trace)
    );

    const places = called.map(
      ({ functionIndex }) =>
        `${Atlas.nameOf(atlas, functionIndex)} ${Atlas.pathOf(atlas, functionIndex)}:${atlas.index.lines[functionIndex]}`
    );

    const sums = runs.map((_, run) =>
      called.reduce((total, { calls }) => total + (calls[run] ?? 0), 0)
    );

    const numbers = runs.map(
      (_, run) => called.filter(({ calls }) => (calls[run] ?? 0) > 0).length
    );

    expect(new Set(places).size).toBe(places.length);
    expect(sums).toEqual(runs.map(({ totals }) => totals.calls));
    expect(numbers).toEqual(runs.map(({ totals }) => totals.functions));
  });
});
