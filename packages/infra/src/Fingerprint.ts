import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import { reportFailure, run } from '@whatthepg/engine/build/Run';
import * as Console from 'effect/Console';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';

const root = path.resolve(import.meta.dirname, '../../..');

const recorder = 'packages/site/scripts/Record.ts';

const Metafile = Schema.fromJsonString(
  Schema.Struct({ inputs: Schema.Record(Schema.String, Schema.Unknown) })
);

const Manifest = Schema.fromJsonString(
  Schema.Struct({ name: Schema.String, version: Schema.String })
);

const isTest = (file: string): boolean => /\.test\.ts$|\/fixtures\//u.test(file);

const engineFiles = run(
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
).pipe(
  Effect.map((listed) =>
    listed
      .split('\n')
      .filter((file) => file !== '' && !isTest(file) && existsSync(`${root}/${file}`))
  )
);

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
});

const packageRoot = /^.*node_modules\/(?:@[^/]+\/)?[^/]+/u;

// WARNING: package managers lay out the same dependency differently, so it counts by its version and not its path.
const describe = (file: string): string => {
  const [dependency] = packageRoot.exec(file) ?? [];

  if (dependency !== undefined) {
    const { name, version } = Schema.decodeSync(Manifest)(
      readFileSync(`${root}/${dependency}/package.json`, 'utf8')
    );

    return `${name}@${version}`;
  }

  const digest = createHash('sha256')
    .update(readFileSync(`${root}/${file}`))
    .digest('hex');

  return `${file} ${digest}`;
};

const fingerprint = Effect.gen(function* () {
  const engine = yield* engineFiles;
  const programs = engine.filter((file) => /^packages\/engine\/src\/.*\.ts$/u.test(file));
  const imported = yield* importsOf([recorder, ...programs]);
  const inputs = new Set([...engine, ...imported].map(describe));

  if (process.argv.includes('--inputs')) return [...inputs].toSorted().join('\n');

  return createHash('sha256')
    .update([...inputs].toSorted().join('\n'))
    .digest('hex')
    .slice(0, 16);
});

fingerprint.pipe(
  Effect.scoped,
  Effect.flatMap(Console.log),
  reportFailure,
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain
);
