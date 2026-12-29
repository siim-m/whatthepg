import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import { repositoryRoot as root } from '@whatthepg/engine/build/Paths';
import { run } from '@whatthepg/engine/build/Run';
import { Command, Flag } from 'effect/cli';
import * as Console from 'effect/Console';
import { Digest } from 'effect/crypto';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';

const recorder = 'packages/site/scripts/Record.ts';

const Metafile = Schema.fromJsonString(
  Schema.Struct({ inputs: Schema.Record(Schema.String, Schema.Unknown) })
);

const Manifest = Schema.fromJsonString(
  Schema.Struct({ name: Schema.String, version: Schema.String })
);

const sha256 = (data: Uint8Array) =>
  Digest.Digest.use((digest) => digest.digestHex(Digest.sha256, data));

const isTest = (file: string): boolean => /\.test\.ts$|\/fixtures\//u.test(file);

const engineFiles = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  const listed = yield* run(
    [
      'git',
      'ls-files',
      '--cached',
      '--others',
      '--exclude-standard',
      'packages/engine',
      'packages/trace',
    ],
    { directory: root }
  );

  return yield* Effect.filter(
    listed.split('\n').filter((file) => file !== '' && !isTest(file)),
    (file) => files.exists(`${root}/${file}`)
  );
});

const importsOf = Effect.fnUntraced(function* (programs: ReadonlyArray<string>) {
  const files = yield* FileSystem.FileSystem;
  const folder = yield* files.makeTempDirectoryScoped();
  const metafile = `${folder}/meta.json`;

  yield* run(
    ['bun', 'build', ...programs, '--target=node', `--outdir=${folder}`, `--metafile=${metafile}`],
    { directory: root }
  );

  const { inputs } = yield* files
    .readFileString(metafile)
    .pipe(Effect.flatMap(Schema.decodeEffect(Metafile)));

  return Object.keys(inputs);
}, Effect.scoped);

const packageRoot = /^.*node_modules\/(?:@[^/]+\/)?[^/]+/u;

// WARNING: package managers lay out the same dependency differently, so it counts by its version and not its path.
const describe = Effect.fnUntraced(function* (file: string) {
  const files = yield* FileSystem.FileSystem;
  const [dependency] = packageRoot.exec(file) ?? [];

  if (dependency !== undefined) {
    const { name, version } = yield* files
      .readFileString(`${root}/${dependency}/package.json`)
      .pipe(Effect.flatMap(Schema.decodeEffect(Manifest)));

    return `${name}@${version}`;
  }

  return `${file} ${yield* sha256(yield* files.readFile(`${root}/${file}`))}`;
});

const inputs = Effect.gen(function* () {
  const engine = yield* engineFiles;
  const programs = engine.filter((file) => /^packages\/engine\/src\/.*\.ts$/u.test(file));
  const imported = yield* importsOf([recorder, ...programs]);

  const described = yield* Effect.forEach(new Set([...engine, ...imported]), describe, {
    concurrency: 16,
  });

  return [...new Set(described)].toSorted().join('\n');
});

const command = Command.make(
  'fingerprint',
  {
    inputs: Flag.Boolean('inputs').pipe(
      Flag.withDefault(false),
      Flag.withDescription('List what it is made from instead')
    ),
  },
  Effect.fnUntraced(function* ({ inputs: listsInputs }) {
    const described = yield* inputs;

    yield* Console.log(
      listsInputs ? described : (yield* sha256(new TextEncoder().encode(described))).slice(0, 16)
    );
  })
).pipe(Command.withDescription('Name the engine that this code builds'));

Command.run(command, { version: '0.0.0' }).pipe(
  Effect.provide([NodeServices.layer, Digest.layerWebCrypto]),
  NodeRuntime.runMain
);
