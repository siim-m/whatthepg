import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import { compileInitdb, compileServer } from './CompileWasm.ts';
import { dist, generatedHeaders, wasmObjects } from './Paths.ts';
import { configureForWasm, fetchSource, readMakefiles } from './PreparePostgres.ts';
import { reportFailure, run, step } from './Run.ts';
import * as Shop from './Shop.ts';
import { writeAtlas } from './WriteAtlas.ts';

const build = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  yield* step('Fetched PostgreSQL', fetchSource);
  yield* step('Configured it for WebAssembly', configureForWasm);
  const log = yield* step('Learned how its makefiles compile it', readMakefiles);

  for (const folder of [wasmObjects, generatedHeaders, dist]) {
    yield* files.makeDirectory(folder, { recursive: true });
  }

  const { units, shims } = yield* compileServer(log);

  yield* step('Built initdb', compileInitdb(log, shims));

  yield* Shop.install;
  yield* Shop.makeShop;
  yield* step('Packed the shop', Shop.pack);

  yield* step(
    'Mapped sites to source',
    Effect.sync(() => {
      writeAtlas(units);
    })
  );
  yield* step('Drew the map', run([process.execPath, `${import.meta.dirname}/MakeMap.ts`]));
});

build.pipe(reportFailure, Effect.provide(NodeServices.layer), NodeRuntime.runMain);
