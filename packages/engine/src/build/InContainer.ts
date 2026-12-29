import { userInfo } from 'node:os';
import { posix as path } from 'node:path';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import { ChildProcess, ChildProcessSpawner } from 'effect/process';
import { engineRoot } from './Paths.ts';

const image = 'whatthepg-toolchain';

const [script = ''] = process.argv.slice(2);

const { uid, gid } = userInfo();

const docker = Effect.fnUntraced(function* (...words: ReadonlyArray<string>) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;

  const code = yield* spawner.exitCode(
    ChildProcess.make('docker', words, { stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
  );

  if (code !== 0) return yield* Effect.die(`docker ${words[0]} ended with code ${code}`);
});

const runInPinnedToolchain = Effect.gen(function* () {
  yield* docker(
    'build',
    '--quiet',
    `--build-arg=WTPG_UID=${uid}`,
    '--tag',
    image,
    `${engineRoot}/docker`
  );
  yield* docker(
    'run',
    '--rm',
    `--user=${uid}:${gid}`,
    '--env=HOME=/tmp',
    // SYNC: c/shims.c gives the WebAssembly Postgres this user.
    `--env=WTPG_UID=${uid}`,
    `--volume=${path.resolve(engineRoot, '../..')}:/whatthepg`,
    '--workdir=/whatthepg/packages/engine',
    image,
    'node',
    `src/${script}`
  );
});

runInPinnedToolchain.pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
