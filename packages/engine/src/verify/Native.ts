import { availableParallelism } from 'node:os';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as CommandLog from '../build/CommandLog.ts';
import { engineRoot, sourceRoot, workRoot } from '../build/Paths.ts';
import { blankLineDirectives, run, step } from '../build/Run.ts';
import * as Shop from '../build/Shop.ts';
import { fetchSource } from '../build/Source.ts';

/** Where the server that GCC compiles for this machine lives, with gcov's counters in it. */
export const nativeRoot = `${workRoot}/native`;

export const buildRoot = `${nativeRoot}/build`;

const installRoot = `${nativeRoot}/root`;

const dataRoot = `${nativeRoot}/data`;

const outputRoot = `${nativeRoot}/output`;

const statementEnd = '\u001E';

const recordedMark = '\u0001';

// WARNING: Postgres' makefiles refuse to build libpq with coverage counters unless this says they are meant.
const make = (...words: ReadonlyArray<string>) =>
  run(['make', `-j${availableParallelism()}`, 'enable_coverage=yes', ...words], {
    directory: buildRoot,
  });

const buildNative = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(`${installRoot}/share/postgresql/extension/pageinspect.control`)) return;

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
  yield* blankLineDirectives(buildRoot);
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
    environment: { WTPG_COMMANDS: log },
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

/** Builds PostgreSQL with GCC and the same driver that the browser build has. */
export const prepare = Effect.gen(function* () {
  yield* step('Fetched PostgreSQL', fetchSource);
  yield* step('Built PostgreSQL with GCC and gcov', buildNative);
  yield* step('Linked the driver', linkServerWithDriver);
});

export interface Statement {
  readonly sql: string;
  /** Whether gcov counts from the start to the end of this statement alone. */
  readonly isRecorded?: boolean;
}

/** Runs statements in one new server, on a copy of the very files that the browser build made. */
export const serve = Effect.fnUntraced(function* (statements: ReadonlyArray<Statement>) {
  const files = yield* FileSystem.FileSystem;
  const script = `${nativeRoot}/script`;

  yield* files.writeFileString(
    script,
    statements
      .map(({ sql, isRecorded }) => `${isRecorded ? recordedMark : ''}${sql}${statementEnd}`)
      .join('')
  );

  for (const folder of [dataRoot, outputRoot]) {
    yield* files.remove(folder, { recursive: true, force: true });
  }

  yield* files.makeDirectory(outputRoot);
  yield* run(['cp', '-r', Shop.shopDirectory, dataRoot]);
  yield* files.chmod(dataRoot, 0o700);
  yield* run(
    [
      `${installRoot}/bin/postgres-driver`,
      '--single',
      '-D',
      dataRoot,
      ...Shop.servingFlags,
      'postgres',
    ],
    { environment: { WTPG_SERVE: script, WTPG_OUTPUT: outputRoot } }
  );

  return yield* Effect.forEach(statements, (_, index) =>
    Effect.all({
      reply: files.readFile(`${outputRoot}/${index}.reply`),
      plans: files
        .readFileString(`${outputRoot}/${index}.plans`)
        .pipe(Effect.map((plans) => plans.split(statementEnd).filter((plan) => plan !== ''))),
    })
  );
});
