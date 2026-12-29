import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Coverage from '@whatthepg/trace/Coverage';
import { Command, Flag } from 'effect/cli';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import { dist } from '../build/Paths.ts';
import { releaseName } from '../build/ReleaseNames.ts';
import * as NodeServer from '../runtime/NodeServer.ts';
import { Check, LineCounts } from './LineCounts.ts';
import { warmUps } from './Queries.ts';

const maxExamples = 300;

const wantedAgreement = 0.9995;

const { atlas, detailOf } = NodeServer.openAtlas();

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

interface Difference {
  readonly place: string;
  readonly ours: number;
  readonly theirs: number;
}

const compareQuery = Effect.fnUntraced(function* ({ sql, files }: LineCounts[number]) {
  const server = yield* Effect.promise(() => NodeServer.boot());

  for (let count = 0; count < warmUps; count += 1) server.run(sql);

  const recorded = hitsByFileAndLine(server.run(sql, { recorded: true }).counts);
  const differences: Array<Difference> = [];
  let lines = 0;
  let ran = 0;
  let sameCount = 0;
  let agreed = 0;

  for (const [path, flat] of Object.entries(files)) {
    const hits = recorded.get(releaseName(path));

    if (hits === undefined || !path.endsWith('.c')) continue;

    for (let index = 0; index < flat.length; index += 2) {
      const line = flat[index] ?? 0;
      const theirs = flat[index + 1] ?? 0;
      const ours = hits.get(line);

      if (ours === undefined) continue;

      lines += 1;

      if (ours > 0 || theirs > 0) ran += 1;

      if (ours > 0 === theirs > 0) agreed += 1;

      if (ours !== theirs) differences.push({ place: `${path}:${line}`, ours, theirs });
      else if (ours > 0) sameCount += 1;
    }
  }

  if (ran === 0) return yield* Effect.die(`Neither build recorded any line of ${sql}`);

  yield* Effect.log(`${sql}
${lines} lines compared: ${agreed} agree on whether the line ran (${((100 * agreed) / lines).toFixed(3)}%).
${ran} lines ran in either build: ${sameCount} have the same count (${((100 * sameCount) / ran).toFixed(1)}%).`);

  return { check: { sql, lines, agreed, ran, sameCount }, differences };
});

const compare = Effect.fnUntraced(function* (showsDifferences: boolean) {
  const files = yield* FileSystem.FileSystem;

  const expected = yield* files
    .readFileString(`${dist}/gcov.json`)
    .pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(LineCounts))));

  const compared = yield* Effect.forEach(expected, compareQuery);
  const checks = compared.map(({ check }) => check);

  if (showsDifferences) {
    for (const { check, differences } of compared) {
      yield* Effect.log(
        [
          check.sql,
          ...differences
            .slice(0, maxExamples)
            .map(({ place, ours, theirs }) => `  ${place}  browser ${ours}, gcov ${theirs}`),
        ].join('\n')
      );
    }
  }

  yield* files.writeFileString(
    `${dist}/check.json`,
    yield* Schema.encodeEffect(Schema.fromJsonString(Check))(checks)
  );

  const lines = checks.reduce((sum, check) => sum + check.lines, 0);
  const agreed = checks.reduce((sum, check) => sum + check.agreed, 0);

  if (agreed < lines * wantedAgreement) {
    return yield* Effect.die('The recorder and gcov disagree about too many lines');
  }
});

const command = Command.make(
  'compare',
  {
    differences: Flag.Boolean('differences').pipe(
      Flag.withDefault(false),
      Flag.withDescription('List the lines that ran a different number of times')
    ),
  },
  ({ differences }) => compare(differences)
).pipe(Command.withDescription('Compare the lines that the recorder and gcov saw run'));

Command.run(command, { version: '0.0.0' }).pipe(
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain
);
