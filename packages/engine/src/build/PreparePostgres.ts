import { availableParallelism } from 'node:os';
import { Digest } from 'effect/crypto';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import { HttpClient } from 'effect/http';
import * as Schedule from 'effect/Schedule';
import * as Schema from 'effect/Schema';
import * as CommandLog from './CommandLog.ts';
import { modules } from './ModuleTable.ts';
import { engineRoot, postgresSource, wasmBuild, workRoot } from './Paths.ts';
import { run } from './Run.ts';

const version = '19.0';

const url = `https://ftp.postgresql.org/pub/source/v${version}/postgresql-${version}.tar.bz2`;

// SYNC: postgresql.org publishes this beside the release, in postgresql-19.0.tar.bz2.sha256.
const checksum = 'a89fd70efbad6a08c7dbed8d4872e3af30170d9e5ca9dc7906523be95b4e692d';

export class WrongChecksum extends Schema.TaggedError<
  WrongChecksum,
  { readonly brand: unique symbol }
>()('WrongChecksum', { url: Schema.String, expected: Schema.String, found: Schema.String }) {
  override get message(): string {
    return `${this.url} has the checksum ${this.found}, where postgresql.org publishes ${this.expected}.`;
  }
}

const patiently = { times: 3, schedule: Schedule.exponential('1 second') };

const download = Effect.gen(function* () {
  const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);
  const digest = yield* Digest.Digest;

  yield* Effect.log(`Downloading ${url}`);

  const archive = yield* client.get(url).pipe(
    Effect.flatMap((response) => response.arrayBuffer),
    Effect.retry(patiently),
    Effect.map((body) => new Uint8Array(body))
  );

  const found = yield* digest.digestHex(Digest.sha256, archive);

  if (found !== checksum) return yield* WrongChecksum.make({ url, expected: checksum, found });

  return archive;
});

const archive = `${workRoot}/postgresql-${version}.tar.bz2`;

const recipeFile = `${workRoot}/recipe`;

// SYNC: these decide what stays in the work folder from one build to the next.
const recipe = [
  'docker/Dockerfile',
  'src/build/capture-ar',
  'src/build/capture-cc',
  'src/build/ModuleTable.ts',
  'src/build/Paths.ts',
  'src/build/PreparePostgres.ts',
  'src/verify/Native.ts',
];

/** Clears the work folder if it was made another way, or in another place, since its files hold absolute paths. */
export const removeOutdatedWork = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;
  const digest = yield* Digest.Digest;

  const contents = yield* Effect.forEach(recipe, (name) =>
    files.readFileString(`${engineRoot}/${name}`)
  );

  const current = yield* digest.digestHex(
    Digest.sha256,
    new TextEncoder().encode([engineRoot, ...contents].join('\n'))
  );

  yield* files.makeDirectory(workRoot, { recursive: true });

  const known = (yield* files.exists(recipeFile)) ? yield* files.readFileString(recipeFile) : '';

  if (known === current) return;

  const outdated = (yield* files.readDirectory(workRoot))
    .map((name) => `${workRoot}/${name}`)
    .filter((path) => path !== archive);

  if (outdated.length > 0) {
    yield* Effect.log(`Starting over, because ${workRoot} is from another version of this build`);
  }

  for (const path of outdated) yield* files.remove(path, { recursive: true, force: true });

  yield* files.writeFileString(recipeFile, current);
});

export const fetchSource = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(postgresSource)) return;

  const draft = `${postgresSource}.part`;

  yield* files.makeDirectory(workRoot, { recursive: true });

  if (!(yield* files.exists(archive))) {
    yield* files.writeFile(`${archive}.part`, yield* download);
    yield* files.rename(`${archive}.part`, archive);
  }

  yield* files.remove(draft, { recursive: true, force: true });
  yield* files.makeDirectory(draft);
  yield* run(['tar', 'xjf', archive, '--strip-components=1', '-C', draft], { isLogged: true });
  yield* files.rename(draft, postgresSource);
});

/** Makes coverage count lines of the C that bison and flex write, not of the grammar files they came from. */
export const blankLineDirectives = (directory: string) =>
  run([
    'find',
    directory,
    '-name',
    '*.c',
    '-exec',
    'sed',
    '--in-place',
    's/^#line .*$//',
    '{}',
    '+',
  ]);

const commandsFile = `${workRoot}/commands.tsv`;

/** Runs Postgres' own setup script, which writes makefiles for the compiler that emconfigure gives it. */
export const configureForWasm = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(`${wasmBuild}/config.status`)) return;

  yield* files.remove(commandsFile, { force: true });
  yield* files.makeDirectory(wasmBuild, { recursive: true });
  yield* run(
    [
      'emconfigure',
      `${postgresSource}/configure`,
      '--host=wasm32-unknown-emscripten',
      '--with-template=linux',
      'CFLAGS=-O2 -sSUPPORT_LONGJMP=wasm',
      'LDFLAGS=-sSUPPORT_LONGJMP=wasm',
      '--without-readline',
      '--without-icu',
      '--without-zlib',
      '--disable-rpath',
      '--with-system-tzdata=/usr/share/zoneinfo',
    ],
    { directory: wasmBuild, isLogged: true }
  );
});

/** Runs make with a stand-in compiler that only writes down its commands, for CompileWasm.ts to run with the recorder added. */
export const readMakefiles = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(commandsFile))
    return CommandLog.parse(yield* files.readFileString(commandsFile));

  const draft = `${commandsFile}.draft`;

  const make = (directory: string, goal: string) =>
    run(
      [
        'make',
        `-j${availableParallelism()}`,
        '-C',
        directory,
        `CC=${engineRoot}/src/build/capture-cc`,
        `AR=${engineRoot}/src/build/capture-ar`,
        'RANLIB=true',
        goal,
      ],
      { directory: wasmBuild, environment: { WTPG_COMMANDS: draft }, isLogged: true }
    );

  yield* files.remove(draft, { force: true });
  // WARNING: asked for at once, both of these write the same headers and get in each other's way.
  yield* make('src/backend', 'generated-headers');
  yield* make('src/backend', 'submake-libpgport');
  yield* make('src/backend', 'postgres');
  yield* make('src/bin/initdb', 'initdb');

  for (const { directory } of modules) yield* make(directory, 'all');

  yield* blankLineDirectives(wasmBuild);
  yield* files.rename(draft, commandsFile);

  return CommandLog.parse(yield* files.readFileString(commandsFile));
});
