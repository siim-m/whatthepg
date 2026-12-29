import { availableParallelism } from 'node:os';
import { posix as path } from 'node:path';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import { dist, postgresSource } from '../build/Paths.ts';
import { reportFailure, run, step } from '../build/Run.ts';
import { LineCounts } from './LineCounts.ts';
import * as Native from './Native.ts';
import { queries, warmUps } from './Queries.ts';

const { nativeRoot, nativeBuild } = Native;

const reports = `${nativeRoot}/reports`;

const GcovReport = Schema.Struct({
  current_working_directory: Schema.String,
  files: Schema.Array(
    Schema.Struct({
      file: Schema.String,
      lines: Schema.Array(Schema.Struct({ line_number: Schema.Int, count: Schema.Int })),
    })
  ),
});

const repositoryPath = (file: string): string | undefined => {
  const root = [`${postgresSource}/`, `${nativeBuild}/`].find((candidate) =>
    file.startsWith(candidate)
  );

  return root === undefined ? undefined : file.slice(root.length);
};

const recordQuery = Effect.fnUntraced(function* (sql: string) {
  const files = yield* FileSystem.FileSystem;

  yield* run(['find', nativeRoot, '-name', '*.gcda', '-delete']);
  yield* Native.serve([
    ...Array.from({ length: warmUps }, () => ({ sql })),
    { sql, isRecorded: true },
  ]);

  yield* run(['rm', '-rf', reports]);
  yield* files.makeDirectory(reports);
  yield* run(
    [
      'sh',
      '-c',
      `find . -name '*.gcda' -print0 | xargs -0 -n 1 -P ${availableParallelism()} sh -c 'gcov --json-format --stdout "$0" > ${reports}/$(echo "$0" | tr / _).json 2>/dev/null'`,
    ],
    { directory: nativeRoot }
  );
  const counts = new Map<string, Map<number, number>>();

  for (const name of yield* files.readDirectory(reports)) {
    const { current_working_directory: directory, files: reported } = yield* files
      .readFileString(`${reports}/${name}`)
      .pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(GcovReport))));

    for (const { file, lines } of reported) {
      const place = repositoryPath(path.resolve(directory, file));

      if (place === undefined) continue;

      const known = counts.get(place) ?? new Map<number, number>();

      for (const { line_number: number, count } of lines) {
        known.set(number, (known.get(number) ?? 0) + count);
      }

      counts.set(place, known);
    }
  }

  return {
    sql,
    files: Object.fromEntries(
      [...counts].map(([place, lines]) => [place, [...lines].flatMap((entry) => entry)])
    ),
  };
});

const verify = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  yield* Native.prepare;

  const recorded = yield* step('Ran the queries', Effect.forEach(queries, recordQuery));

  yield* files.makeDirectory(dist, { recursive: true });
  yield* files.writeFileString(
    `${dist}/gcov.json`,
    yield* Schema.encodeEffect(Schema.fromJsonString(LineCounts))(recorded)
  );
});

verify.pipe(reportFailure, Effect.provide(NodeServices.layer), NodeRuntime.runMain);
