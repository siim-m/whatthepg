import { availableParallelism } from 'node:os';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Path from 'effect/Path';
import * as Schema from 'effect/Schema';
import { dist, postgresSource } from '../build/Paths.ts';
import { run, step } from '../build/Run.ts';
import { LineCounts } from './LineCounts.ts';
import * as Native from './Native.ts';
import { queries, warmUps } from './Queries.ts';

const { nativeRoot, nativeBuild } = Native;

const GcovReport = Schema.fromJsonString(
  Schema.Struct({
    current_working_directory: Schema.String,
    files: Schema.Array(
      Schema.Struct({
        file: Schema.String,
        lines: Schema.Array(Schema.Struct({ line_number: Schema.Int, count: Schema.Int })),
      })
    ),
  })
);

const repositoryPath = (file: string): string | undefined => {
  const root = [`${postgresSource}/`, `${nativeBuild}/`].find((candidate) =>
    file.startsWith(candidate)
  );

  return root === undefined ? undefined : file.slice(root.length);
};

const recordQuery = Effect.fnUntraced(function* (sql: string) {
  const files = yield* FileSystem.FileSystem;

  const path = yield* Path.Path;
  const findCounters = files.glob('**/*.gcda', { root: nativeRoot });

  for (const counters of yield* findCounters) yield* files.remove(`${nativeRoot}/${counters}`);

  yield* Native.serve([
    ...Array.from({ length: warmUps }, () => ({ sql })),
    { sql, isRecorded: true },
  ]);

  const reports = yield* Effect.forEach(
    yield* findCounters,
    (counters) =>
      run(['gcov', '--json-format', '--stdout', counters], { directory: nativeRoot }).pipe(
        Effect.flatMap(Schema.decodeEffect(GcovReport))
      ),
    { concurrency: availableParallelism() }
  );

  const counts = new Map<string, Map<number, number>>();

  for (const { current_working_directory: directory, files: reported } of reports) {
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

verify.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
