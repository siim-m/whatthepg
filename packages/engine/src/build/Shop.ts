import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import { seed, settings } from '../runtime/Postgres.ts';
import { modules } from './ModuleTable.ts';
import { wasmBuild, engineRoot, wasmInstall, dist, postgresSource, workRoot } from './Paths.ts';
import { run, step } from './Run.ts';

const share = `${wasmInstall}/share`;

const catalogFiles = [
  `${wasmBuild}/src/backend/snowball/snowball_create.sql`,
  `${wasmBuild}/src/include/catalog/postgres.bki`,
  `${wasmBuild}/src/include/catalog/system_constraints.sql`,
  `${postgresSource}/src/backend/catalog/system_functions.sql`,
  `${postgresSource}/src/backend/catalog/system_views.sql`,
  `${postgresSource}/src/backend/catalog/information_schema.sql`,
  `${postgresSource}/src/backend/catalog/sql_features.txt`,
  `${postgresSource}/src/backend/utils/errcodes.txt`,
  `${postgresSource}/src/backend/utils/misc/postgresql.conf.sample`,
  `${postgresSource}/src/backend/libpq/pg_hba.conf.sample`,
  `${postgresSource}/src/backend/libpq/pg_ident.conf.sample`,
  `${postgresSource}/src/backend/libpq/pg_hosts.conf.sample`,
];

/** Lays the programs and their files out the way `make install` would. */
export const install = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  yield* files.remove(wasmInstall, { recursive: true, force: true });

  for (const folder of ['bin', 'lib', 'share/extension', 'share/tsearch_data']) {
    yield* files.makeDirectory(`${wasmInstall}/${folder}`, { recursive: true });
  }

  yield* run(['cp', ...catalogFiles, share]);
  yield* run(['cp', '-r', `${postgresSource}/src/timezone/tznames`, `${share}/timezonesets`]);

  const extensions = yield* files.glob(
    modules
      .filter(({ isExtension }) => isExtension)
      .map(({ directory }) => `${directory}/*.{control,sql}`),
    { root: postgresSource }
  );

  const stopWords = yield* files.glob('src/backend/snowball/stopwords/*.stop', {
    root: postgresSource,
  });

  const copyFromSource = (names: ReadonlyArray<string>, folder: string) =>
    run(['cp', ...names, `${share}/${folder}`], { directory: postgresSource });

  yield* copyFromSource(extensions, 'extension');
  yield* copyFromSource(stopWords, 'tsearch_data');

  for (const { name } of modules) {
    yield* files.writeFileString(`${wasmInstall}/lib/${name}.so`, '');
  }

  yield* files.writeFileString(`${wasmInstall}/bin/package.json`, '{"type":"commonjs"}');

  for (const program of ['postgres', 'initdb']) {
    const code = yield* files.readFileString(`${workRoot}/${program}.cjs`);

    yield* files.writeFileString(`${wasmInstall}/bin/${program}`, `#!/usr/bin/env node\n${code}`);
    yield* files.chmod(`${wasmInstall}/bin/${program}`, 0o755);
    yield* files.copyFile(`${workRoot}/${program}.wasm`, `${wasmInstall}/bin/${program}.wasm`);
  }
});

/** The demo database's files, as Postgres keeps them on disk. */
export const shopData = `${workRoot}/shop`;

const flagsFor = (settings: Readonly<Record<string, string>>): ReadonlyArray<string> =>
  Object.entries(settings).flatMap(([name, value]) => ['-c', `${name}=${value}`]);

/** The settings that visitors' queries run under. */
export const servingFlags = flagsFor(settings);

const loadingFlags = flagsFor({
  autovacuum: 'off',
  fsync: 'off',
  wal_level: 'minimal',
  max_wal_senders: '0',
  wal_recycle: 'off',
  min_wal_size: '2MB',
  max_wal_size: '32MB',
  log_min_messages: 'error',
  io_method: 'sync',
});

// WARNING: this server reads its input as a file, which a shell's `<` gives it and a pipe from Node.js might not.
const runSqlFile = (database: string, file: string) =>
  run(
    [
      'sh',
      '-c',
      `${wasmInstall}/bin/postgres --single -j -D ${shopData} ${loadingFlags.join(' ')} ${database} < ${file}`,
    ],
    { environment: { WTPG_SEED: seed }, isLogged: true }
  );

const dropTemplate = Effect.fnUntraced(function* (name: string, connectedTo: string) {
  const files = yield* FileSystem.FileSystem;
  const script = `${shopData}.sql`;

  yield* files.writeFileString(
    script,
    [
      `UPDATE pg_database SET datistemplate = false WHERE datname = '${name}';`,
      `DROP DATABASE ${name};`,
      'CHECKPOINT;',
      '',
    ].join('\n\n')
  );
  yield* runSqlFile(connectedTo, script);
  yield* files.remove(script);
});

/** Creates the demo database with Postgres' own initdb, then runs sql/seed.sql in it. */
export const makeShop = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  yield* files.remove(shopData, { recursive: true, force: true });
  yield* step(
    'Ran initdb',
    run(
      [
        `${wasmInstall}/bin/initdb`,
        '-D',
        shopData,
        '--username=postgres',
        '--encoding=UTF8',
        '--no-locale',
        '--auth=trust',
        '--wal-segsize=1',
        '--no-sync',
      ],
      { isLogged: true }
    )
  );

  // WARNING: each database holds its own 7 MB copy of the catalogs, so the shop keeps only one.
  yield* dropTemplate('template0', 'template1');
  yield* step('Filled the shop', runSqlFile('postgres', `${engineRoot}/sql/seed.sql`));
  yield* dropTemplate('template1', 'postgres');
});

const timeZoneFolders = [
  'UTC',
  'GMT',
  'Etc',
  'Africa',
  'America',
  'Antarctica',
  'Asia',
  'Atlantic',
  'Australia',
  'Europe',
  'Indian',
  'Pacific',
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
  yield* run(['cp', '-r', shopData, `${root}/pg/data`]);
  yield* run(['cp', '-r', `${wasmInstall}/lib`, `${root}/pg/lib`]);

  for (const folder of ['extension', 'timezonesets', 'tsearch_data']) {
    yield* run(['cp', '-r', `${share}/${folder}`, `${root}/pg/share/${folder}`]);
  }

  yield* files.makeDirectory(`${root}/usr/share/zoneinfo`, { recursive: true });
  yield* run([
    'cp',
    '-r',
    ...timeZoneFolders.map((folder) => `/usr/share/zoneinfo/${folder}`),
    `${root}/usr/share/zoneinfo`,
  ]);

  const archive = `${dist}/shop.tar`;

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
