import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as Atlas from '@whatthepg/trace/Atlas';
import { describe, expect, it } from 'vitest';
import { openSavedFiles } from '#lib/data/SavedFiles.server.ts';
import * as Functions from './CalledFunctions.ts';

const folder = fileURLToPath(new URL('../../../static', import.meta.url));

describe.skipIf(!existsSync(`${folder}/recordings/lookup.bin.gz`))('the functions', () => {
  it('that two runs called are each listed once, with all their calls', async () => {
    const { atlas, recording } = openSavedFiles(folder);
    const runs = await recording('lookup');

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
