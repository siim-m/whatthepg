import { availableParallelism } from 'node:os';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import * as CommandLog from '../build/CommandLog.ts';
import { engineRoot, outputRoot, sourceRoot, workRoot } from '../build/Paths.ts';
import { reportFailure, run, step } from '../build/Run.ts';
import * as Shop from '../build/Shop.ts';
import { fetchSource } from '../build/Source.ts';
import { LineCounts } from './LineCounts.ts';
import { queries, warmUps } from './Queries.ts';

const nativeRoot = `${workRoot}/native`;

const buildRoot = `${nativeRoot}/build`;

const installRoot = `${nativeRoot}/root`;

const dataRoot = `${nativeRoot}/shop`;

const reports = `${nativeRoot}/reports`;

const recordingEnd = '\u001E';

const recordedMark = '\u0001';

// WARNING: Postgres' makefiles refuse to build libpq with coverage counters unless this says they are meant.
const make = (...words: ReadonlyArray<string>) =>
  run(['make', `-j${availableParallelism()}`, 'enable_coverage=yes', ...words], {
    directory: buildRoot,
  });

const buildNative = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(`${installRoot}/share/extension/pageinspect.control`)) return;

  yield* files.makeDirectory(buildRoot, { recursive: true });
  yield* run(
    [
      `${sourceRoot}/configure`,
      `--prefix=${installRoot}`,
      '--without-readline',
      '--without-icu',
      '--without-zlib',
      '--with-system-tzdata=/usr/share/zoneinfo',
      'CC=gcc',
      'CFLAGS=-O0 --coverage',
      'LDFLAGS=--coverage',
    ],
    { directory: buildRoot }
  );
  yield* make('--silent', 'install');
  yield* make('--silent', '-C', 'contrib/pageinspect', 'install');
});

const linkServerWithDriver = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;
  const log = `${nativeRoot}/link.tsv`;
  const server = `${buildRoot}/src/backend/postgres`;

  yield* files.remove(log, { force: true });
  yield* files.remove(server, { force: true });
  yield* run(['make', '-C', 'src/backend', 'postgres', `CC=${engineRoot}/docker/capture-cc`], {
    directory: buildRoot,
    environment: { WYQ_COMMANDS: log },
  });
  const program = CommandLog.parse(yield* files.readFileString(log)).programs.get(server);

  const support = ['driver', 'gcov_trace'].map((name) => ({
    source: `${engineRoot}/c/${name}.c`,
    object: `${nativeRoot}/${name}.o`,
  }));

  for (const { source, object } of support) {
    yield* run([
      'gcc',
      '-O0',
      ...(source.endsWith('driver.c') ? ['--coverage'] : []),
      '-w',
      '-fno-strict-aliasing',
      '-fwrapv',
      '-D_GNU_SOURCE',
      `-I${buildRoot}/src/include`,
      `-I${sourceRoot}/src/include`,
      `-I${sourceRoot}/src/backend`,
      '-c',
      '-o',
      object,
      source,
    ]);
  }

  yield* run([
    'gcc',
    '--coverage',
    '-Wl,--export-dynamic',
    ...(program?.objects ?? []).filter((object) => !object.endsWith('/tcop/postgres.o')),
    ...support.map(({ object }) => object),
    `${buildRoot}/src/common/libpgcommon_srv.a`,
    `${buildRoot}/src/port/libpgport_srv.a`,
    '-lm',
    '-ldl',
    '-lpthread',
    '-lrt',
    '-o',
    `${installRoot}/bin/postgres-driver`,
  ]);
});

const GcovReport = Schema.Struct({
  files: Schema.Array(
    Schema.Struct({
      file: Schema.String,
      lines: Schema.Array(Schema.Struct({ line_number: Schema.Int, count: Schema.Int })),
    })
  ),
});

const repositoryPath = (file: string): string | undefined => {
  const root = [`${sourceRoot}/`, `${buildRoot}/`].find((candidate) => file.startsWith(candidate));

  if (root !== undefined) return file.slice(root.length);

  return file.startsWith('/') ? undefined : `src/backend/${file.replace(/^(?:\.\.?\/)+/u, '')}`;
};

const recordQuery = Effect.fnUntraced(function* (sql: string) {
  const files = yield* FileSystem.FileSystem;
  const script = `${nativeRoot}/script`;
  const output = `${nativeRoot}/output`;

  yield* files.makeDirectory(output, { recursive: true });
  yield* files.writeFileString(
    script,
    [...Array.from({ length: warmUps }, () => sql), `${recordedMark}${sql}`]
      .map((query) => `${query}${recordingEnd}`)
      .join('')
  );
  yield* run(['find', nativeRoot, '-name', '*.gcda', '-delete']);
  yield* run(['rm', '-rf', `${dataRoot}-copy`]);
  yield* run(['cp', '-r', dataRoot, `${dataRoot}-copy`]);
  yield* run(
    [
      `${installRoot}/bin/postgres-driver`,
      '--single',
      '-D',
      `${dataRoot}-copy`,
      ...Shop.servingFlags,
      'postgres',
    ],
    { environment: { WYQ_SERVE: script, WYQ_OUTPUT: output } }
  );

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
    const { files: reported } = yield* files
      .readFileString(`${reports}/${name}`)
      .pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(GcovReport))));

    for (const { file, lines } of reported) {
      const path = repositoryPath(file);

      if (path === undefined) continue;

      const known = counts.get(path) ?? new Map<number, number>();

      for (const { line_number: number, count } of lines) {
        known.set(number, (known.get(number) ?? 0) + count);
      }

      counts.set(path, known);
    }
  }

  return {
    sql,
    files: Object.fromEntries(
      [...counts].map(([path, lines]) => [path, [...lines].flatMap((entry) => entry)])
    ),
  };
});

const verify = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  yield* step('Fetched PostgreSQL', fetchSource);
  yield* step('Built PostgreSQL with GCC and gcov', buildNative);
  yield* step('Linked the driver', linkServerWithDriver);
  yield* Shop.makeShop(`${installRoot}/bin`, dataRoot);

  const recorded = yield* step('Ran the queries', Effect.forEach(queries, recordQuery));

  yield* files.makeDirectory(outputRoot, { recursive: true });
  yield* files.writeFileString(
    `${outputRoot}/gcov.json`,
    yield* Schema.encodeEffect(Schema.fromJsonString(LineCounts))(recorded)
  );
});

verify.pipe(reportFailure, Effect.provide(NodeServices.layer), NodeRuntime.runMain);
