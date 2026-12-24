import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import { seed, settings } from '../runtime/Postgres.ts';
import { modules } from './ModuleTable.ts';
import { buildRoot, engineRoot, installRoot, outputRoot, sourceRoot, workRoot } from './Paths.ts';
import { run, step } from './Run.ts';

const share = `${installRoot}/share`;

const catalogFiles = [
  `${buildRoot}/src/include/catalog/postgres.bki`,
  `${buildRoot}/src/include/catalog/system_constraints.sql`,
  `${sourceRoot}/src/backend/catalog/system_functions.sql`,
  `${sourceRoot}/src/backend/catalog/system_views.sql`,
  `${sourceRoot}/src/backend/catalog/information_schema.sql`,
  `${sourceRoot}/src/backend/catalog/sql_features.txt`,
  `${sourceRoot}/src/backend/utils/errcodes.txt`,
  `${sourceRoot}/src/backend/utils/misc/postgresql.conf.sample`,
  `${sourceRoot}/src/backend/libpq/pg_hba.conf.sample`,
  `${sourceRoot}/src/backend/libpq/pg_ident.conf.sample`,
  `${sourceRoot}/src/backend/libpq/pg_hosts.conf.sample`,
];

/** Lays the programs and their files out the way `make install` would. */
export const install = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  yield* files.remove(installRoot, { recursive: true, force: true });

  for (const folder of ['bin', 'lib', 'share/extension', 'share/tsearch_data']) {
    yield* files.makeDirectory(`${installRoot}/${folder}`, { recursive: true });
  }

  yield* run(['cp', ...catalogFiles, share]);
  yield* run(['cp', '-r', `${sourceRoot}/src/timezone/tznames`, `${share}/timezonesets`]);
  yield* run([
    'sh',
    '-c',
    `cp ${modules
      .map(
        ({ directory }) => `${sourceRoot}/${directory}/*.control ${sourceRoot}/${directory}/*.sql`
      )
      .join(' ')} ${share}/extension`,
  ]);

  // WARNING: the stemmers for full-text search in 30 languages would add a megabyte, so initdb gets an empty script.
  yield* files.writeFileString(`${share}/snowball_create.sql`, '');

  for (const { name } of modules) {
    yield* files.writeFileString(`${installRoot}/lib/${name}.so`, '');
  }

  yield* files.writeFileString(`${installRoot}/bin/package.json`, '{"type":"commonjs"}');

  for (const program of ['postgres', 'initdb']) {
    const code = yield* files.readFileString(`${workRoot}/${program}.cjs`);

    yield* files.writeFileString(`${installRoot}/bin/${program}`, `#!/usr/bin/env node\n${code}`);
    yield* files.chmod(`${installRoot}/bin/${program}`, 0o755);
    yield* files.copyFile(`${workRoot}/${program}.wasm`, `${installRoot}/bin/${program}.wasm`);
  }
});

/** Settings for loading data quickly and leaving little write-ahead log behind. */
const loadingSettings = {
  autovacuum: 'off',
  fsync: 'off',
  wal_level: 'minimal',
  max_wal_senders: '0',
  wal_recycle: 'off',
  min_wal_size: '2MB',
  max_wal_size: '32MB',
  log_min_messages: 'error',
  io_method: 'sync',
};

const flagsFor = (values: Readonly<Record<string, string>>): ReadonlyArray<string> =>
  Object.entries(values).flatMap(([name, value]) => ['-c', `${name}=${value}`]);

const settingFlags = flagsFor(loadingSettings);

/** The settings that visitors' queries run under. */
export const servingFlags = flagsFor(settings);

const dataRoot = `${workRoot}/shop`;

const runScript = (program: string, dataDirectory: string, script: string, database: string) =>
  run(
    [
      'sh',
      '-c',
      `${program} --single -j -D ${dataDirectory} ${settingFlags.join(' ')} ${database} < ${script}`,
    ],
    { environment: { WYQ_SEED: seed } }
  );

const dropDatabase = (name: string): string =>
  [
    `UPDATE pg_database SET datistemplate = false WHERE datname = '${name}';`,
    `DROP DATABASE ${name};`,
    'CHECKPOINT;',
    '',
  ].join('\n\n');

/** Creates the demo database with Postgres' own initdb, then runs sql/seed.sql in it. */
export const makeShop = Effect.fnUntraced(function* (programs: string, dataDirectory: string) {
  const files = yield* FileSystem.FileSystem;
  const [initdb, postgres] = [`${programs}/initdb`, `${programs}/postgres`];

  yield* files.remove(dataDirectory, { recursive: true, force: true });
  yield* step(
    'Ran initdb',
    run([
      initdb,
      '-D',
      dataDirectory,
      '--username=postgres',
      '--encoding=UTF8',
      '--no-locale',
      '--auth=trust',
      '--wal-segsize=1',
      '--no-sync',
    ])
  );

  const script = `${dataDirectory}.sql`;

  // WARNING: each database holds its own 7 MB copy of the catalogs, so the shop keeps only one.
  yield* files.writeFileString(script, dropDatabase('template0'));
  yield* runScript(postgres, dataDirectory, script, 'template1');
  yield* step(
    'Filled the shop',
    runScript(postgres, dataDirectory, `${engineRoot}/sql/seed.sql`, 'postgres')
  );
  yield* files.writeFileString(script, dropDatabase('template1'));
  yield* runScript(postgres, dataDirectory, script, 'postgres');
  yield* files.remove(script);
});

export const shopDirectory = dataRoot;

/** Time zones that the browser build carries, from the image's tzdata package. */
const zones = [
  'UTC',
  'GMT',
  'Etc/UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Tallinn',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Australia/Sydney',
];

/** Packs what the server reads at run time into one archive, rooted at `/`. */
export const pack = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;
  const root = `${workRoot}/image`;

  yield* files.remove(root, { recursive: true, force: true });
  yield* files.makeDirectory(`${root}/pg/bin`, { recursive: true });
  yield* files.makeDirectory(`${root}/pg/share`, { recursive: true });
  yield* files.writeFileString(`${root}/pg/bin/postgres`, '');
  yield* files.chmod(`${root}/pg/bin/postgres`, 0o755);
  yield* run(['cp', '-r', dataRoot, `${root}/pg/data`]);
  yield* run(['cp', '-r', `${installRoot}/lib`, `${root}/pg/lib`]);

  for (const folder of ['extension', 'timezonesets', 'tsearch_data']) {
    yield* run(['cp', '-r', `${share}/${folder}`, `${root}/pg/share/${folder}`]);
  }

  for (const zone of zones) {
    yield* run([
      'install',
      '-D',
      `/usr/share/zoneinfo/${zone}`,
      `${root}/usr/share/zoneinfo/${zone}`,
    ]);
  }

  const archive = `${outputRoot}/shop.tar`;

  yield* run([
    'tar',
    '--create',
    `--file=${archive}`,
    '--format=ustar',
    '--sort=name',
    '--mtime=@0',
    '--owner=0',
    '--group=0',
    '--numeric-owner',
    `--directory=${root}`,
    'pg',
    'usr',
  ]);
  yield* run(['gzip', '--force', '--best', '--no-name', archive]);
});
