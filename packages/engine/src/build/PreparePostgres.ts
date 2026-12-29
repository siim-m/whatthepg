import * as Crypto from 'node:crypto';
import { availableParallelism } from 'node:os';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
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
    return `${this.url} has the checksum ${this.found}, where postgresql.org publishes ${this.expected}. It has been deleted, so run this again.`;
  }
}

const download = Effect.fnUntraced(function* (archive: string) {
  const files = yield* FileSystem.FileSystem;
  const draft = `${archive}.part`;

  yield* run(['curl', '--fail', '--silent', '--show-error', '--location', '--output', draft, url], {
    isLogged: true,
  });

  const found = Crypto.createHash('sha256')
    .update(yield* files.readFile(draft))
    .digest('hex');

  if (found !== checksum) {
    yield* files.remove(draft);

    return yield* WrongChecksum.make({ url, expected: checksum, found });
  }

  yield* files.rename(draft, archive);
});

export const fetchSource = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(postgresSource)) return;

  const archive = `${workRoot}/postgresql-${version}.tar.bz2`;
  const draft = `${postgresSource}.part`;

  yield* files.makeDirectory(workRoot, { recursive: true });

  if (!(yield* files.exists(archive))) yield* download(archive);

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
