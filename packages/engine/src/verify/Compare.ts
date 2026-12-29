import { readFileSync, writeFileSync } from 'node:fs';
import * as Coverage from '@whatthepg/trace/Coverage';
import * as Schema from 'effect/Schema';
import { dist } from '../build/Paths.ts';
import { releaseName } from '../build/ReleaseNames.ts';
import * as NodeServer from '../runtime/NodeServer.ts';
import { Check, LineCounts } from './LineCounts.ts';
import { warmUps } from './Queries.ts';

const maxExamples = 15;

const wantedAgreement = 0.9995;

const { atlas, detailOf } = NodeServer.openAtlas();

const expected = Schema.decodeSync(Schema.fromJsonString(LineCounts))(
  readFileSync(`${dist}/gcov.json`, 'utf8')
);

const hitsByFileAndLine = (
  counts: Uint32Array
): ReadonlyMap<string, ReadonlyMap<number, number>> => {
  const files = new Map<string, Map<number, number>>();

  for (let index = 0; index < atlas.functionCount; index += 1) {
    const detail = detailOf(index);

    if (detail === undefined) continue;

    const base = atlas.baseOfFunction[index] ?? 0;
    const path = atlas.index.files[atlas.index.fileOf[index] ?? 0]?.path ?? '';
    const lines = files.get(path) ?? new Map<number, number>();

    for (const [line, hits] of Coverage.lineHits(detail, (region) => counts[base + region] ?? 0)) {
      lines.set(line, (lines.get(line) ?? 0) + hits);
    }

    files.set(path, lines);
  }

  return files;
};

const checks: Array<Check[number]> = [];

for (const { sql, files } of expected) {
  const server = await NodeServer.boot();

  for (let count = 0; count < warmUps; count += 1) server.run(sql);

  const recorded = hitsByFileAndLine(server.run(sql, { recorded: true }).counts);
  const differences: Array<readonly [place: string, ours: number, theirs: number]> = [];
  let compared = 0;
  let ran = 0;
  let sameRan = 0;
  let same = 0;

  for (const [path, flat] of Object.entries(files)) {
    const lines = recorded.get(releaseName(path));

    if (lines === undefined || !path.endsWith('.c')) continue;

    for (let index = 0; index < flat.length; index += 2) {
      const line = flat[index] ?? 0;
      const theirs = flat[index + 1] ?? 0;
      const ours = lines.get(line);

      if (ours === undefined) continue;

      compared += 1;

      if (ours > 0 || theirs > 0) ran += 1;

      if (ours > 0 === theirs > 0) same += 1;

      if (ours === theirs) {
        if (ours > 0) sameRan += 1;
      } else differences.push([`${path}:${line}`, ours, theirs]);
    }
  }

  if (ran === 0) throw new Error(`Neither build recorded any line of ${sql}`);

  checks.push({ sql, lines: compared, agreed: same, ran, sameCount: sameRan });
  console.log(`\n${sql}`);
  console.log(
    `${compared} lines compared: ${same} agree on whether the line ran (${((100 * same) / compared).toFixed(3)}%).`
  );
  console.log(
    `${ran} lines ran in either build: ${sameRan} have the same count (${((100 * sameRan) / ran).toFixed(1)}%).`
  );

  if (process.argv.includes('--differences')) {
    for (const [place, ours, theirs] of differences.slice(0, maxExamples * 20)) {
      console.log(`  ${place}  browser ${ours}, gcov ${theirs}`);
    }
  }
}

writeFileSync(`${dist}/check.json`, Schema.encodeSync(Schema.fromJsonString(Check))(checks));

const total = checks.reduce(
  (sum, { lines, agreed }) => ({ lines: sum.lines + lines, agreed: sum.agreed + agreed }),
  { lines: 0, agreed: 0 }
);

if (total.agreed < total.lines * wantedAgreement) {
  throw new Error('The recorder and gcov disagree about too many lines');
}
