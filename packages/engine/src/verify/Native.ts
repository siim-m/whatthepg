import { availableParallelism } from 'node:os';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as CommandLog from '../build/CommandLog.ts';
import { engineRoot, postgresSource, workRoot } from '../build/Paths.ts';
import { fetchSource } from '../build/PreparePostgres.ts';
import { blankLineDirectives, run, step } from '../build/Run.ts';
import * as Shop from '../build/Shop.ts';

/** Where the server that GCC compiles for this machine lives, with gcov's counters in it. */
export const nativeRoot = `${workRoot}/native`;

export const nativeBuild = `${nativeRoot}/build`;

const nativeInstall = `${nativeRoot}/install`;

const nativeData = `${nativeRoot}/data`;

const nativeReplies = `${nativeRoot}/replies`;

const statementEnd = '\u001E';

const recordedMark = '\u0001';

// WARNING: Postgres' makefiles refuse to build libpq with coverage counters unless this says they are meant.
const make = (...words: ReadonlyArray<string>) =>
  run(['make', `-j${availableParallelism()}`, 'enable_coverage=yes', ...words], {
    directory: nativeBuild,
  });

const buildNative = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(`${nativeInstall}/share/postgresql/extension/pageinspect.control`))
    return;

  yield* files.makeDirectory(nativeBuild, { recursive: true });
  yield* run(
    [
      `${postgresSource}/configure`,
      `--prefix=${nativeInstall}`,
      '--without-readline',
      '--without-icu',
      '--without-zlib',
      '--with-system-tzdata=/usr/share/zoneinfo',
      'CC=gcc',
      'CFLAGS=-O0 --coverage',
      'LDFLAGS=--coverage',
    ],
    { directory: nativeBuild }
  );
  yield* make('--silent', 'install');
  yield* blankLineDirectives(nativeBuild);
  yield* make('--silent', 'install');
  yield* make('--silent', '-C', 'contrib/pageinspect', 'install');
});

const linkServerWithDriver = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;
  const log = `${nativeRoot}/link.tsv`;
  const server = `${nativeBuild}/src/backend/postgres`;

  yield* files.remove(log, { force: true });
  yield* files.remove(server, { force: true });
  yield* run(['make', '-C', 'src/backend', 'postgres', `CC=${engineRoot}/docker/capture-cc`], {
    directory: nativeBuild,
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
      `-I${nativeBuild}/src/include`,
      `-I${postgresSource}/src/include`,
      `-I${postgresSource}/src/backend`,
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
    `${nativeBuild}/src/common/libpgcommon_srv.a`,
    `${nativeBuild}/src/port/libpgport_srv.a`,
    '-lm',
    '-ldl',
    '-lpthread',
    '-lrt',
    '-o',
    `${nativeInstall}/bin/postgres-driver`,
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

  for (const folder of [nativeData, nativeReplies]) {
    yield* files.remove(folder, { recursive: true, force: true });
  }

  yield* files.makeDirectory(nativeReplies);
  yield* run(['cp', '-r', Shop.shopData, nativeData]);
  yield* files.chmod(nativeData, 0o700);
  yield* run(
    [
      `${nativeInstall}/bin/postgres-driver`,
      '--single',
      '-D',
      nativeData,
      ...Shop.servingFlags,
      'postgres',
    ],
    { environment: { WTPG_SERVE: script, WTPG_OUTPUT: nativeReplies } }
  );

  return yield* Effect.forEach(statements, (_, index) =>
    Effect.all({
      reply: files.readFile(`${nativeReplies}/${index}.reply`),
      plans: files
        .readFileString(`${nativeReplies}/${index}.plans`)
        .pipe(Effect.map((plans) => plans.split(statementEnd).filter((plan) => plan !== ''))),
    })
  );
});
