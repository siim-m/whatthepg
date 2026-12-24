import { availableParallelism } from 'node:os';
import { posix as path } from 'node:path';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Array from 'effect/Array';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Order from 'effect/Order';
import * as Schema from 'effect/Schema';
import * as CommandLog from './CommandLog.ts';
import * as ModuleTable from './ModuleTable.ts';
import {
  basesFile,
  buildRoot,
  engineRoot,
  generatedRoot,
  outputRoot,
  sourceRoot,
  unitRoot,
  workRoot,
} from './Paths.ts';
import { reportFailure, run, step } from './Run.ts';
import * as Shop from './Shop.ts';
import { fetchSource } from './Source.ts';
import * as Toolchain from './Toolchain.ts';
import { Unit } from './Unit.ts';

const parallelism = availableParallelism();

const firstSite = 16;

const Bases = Schema.Record(Schema.String, Schema.Int);

const configure = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(`${buildRoot}/config.status`)) return;

  yield* files.makeDirectory(buildRoot, { recursive: true });
  yield* run(['emconfigure', `${sourceRoot}/configure`, ...Toolchain.configureFlags], {
    directory: buildRoot,
  });
});

const captureCommands = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;
  const log = `${workRoot}/commands.tsv`;

  if (yield* files.exists(log)) return CommandLog.parse(yield* files.readFileString(log));

  const draft = `${log}.draft`;
  const tools = `${engineRoot}/docker`;
  const make = (directory: string, ...goals: ReadonlyArray<string>) =>
    run(
      [
        'make',
        `-j${parallelism}`,
        '-C',
        directory,
        `CC=${tools}/capture-cc`,
        `AR=${tools}/capture-ar`,
        'RANLIB=true',
        ...goals,
      ],
      { directory: buildRoot, environment: { WYQ_COMMANDS: draft } }
    );

  yield* files.remove(draft, { force: true });
  yield* make('src/backend', 'submake-libpgport', 'generated-headers');
  yield* make('src/backend', 'postgres');
  yield* make('src/bin/initdb', 'initdb');
  yield* Effect.forEach(ModuleTable.modules, ({ directory }) => make(directory, 'all'), {
    discard: true,
  });
  // WARNING: bison and flex point the compiler back at their grammar files, whose line numbers coverage doesn't follow.
  yield* run([
    'find',
    buildRoot,
    '-name',
    '*.c',
    '-exec',
    'sed',
    '--in-place',
    's/^#line .*$//',
    '{}',
    '+',
  ]);
  yield* files.rename(draft, log);

  return CommandLog.parse(yield* files.readFileString(log));
});

const unitName = (object: string): string =>
  path.relative(buildRoot, object).replaceAll('/', '__').replace(/\.o$/u, '');

interface UnitFiles {
  readonly name: string;
  readonly unit: Unit;
}

const instrumentUnit = Effect.fnUntraced(function* (
  compile: CommandLog.Compile,
  extraFlags: ReadonlyArray<string>
) {
  const files = yield* FileSystem.FileSystem;
  const name = unitName(compile.object);
  const base = `${unitRoot}/${name}`;

  yield* run(
    [
      'emcc',
      ...Toolchain.compileFlags,
      ...compile.flags,
      ...extraFlags,
      ...Toolchain.irFlags,
      '-o',
      `${base}.ll`,
      compile.source,
    ],
    { directory: compile.directory }
  );
  yield* run([
    process.execPath,
    `${import.meta.dirname}/InstrumentUnit.ts`,
    `${base}.ll`,
    `${base}.sites.ll`,
    `${base}.json`,
    sourceRoot,
    buildRoot,
  ]);
  yield* files.remove(`${base}.ll`);
  const unit = yield* files
    .readFileString(`${base}.json`)
    .pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(Unit))));

  return { name, unit } satisfies UnitFiles;
});

const compileUnit = Effect.fnUntraced(function* ({ name }: UnitFiles, base: number) {
  const files = yield* FileSystem.FileSystem;
  const stem = `${unitRoot}/${name}`;
  const ir = yield* files.readFileString(`${stem}.sites.ll`);

  yield* files.writeFileString(
    `${stem}.final.ll`,
    ir.replaceAll(/wyq:(\d+)/gu, (_, site: string) => String(base + Number(site)))
  );
  yield* run(['emcc', ...Toolchain.compileFlags, '-c', '-o', `${stem}.o`, `${stem}.final.ll`]);
  yield* files.remove(`${stem}.final.ll`);
  yield* files.remove(`${stem}.sites.ll`);

  return `${stem}.o`;
});

const compilePlain = Effect.fnUntraced(function* (compile: CommandLog.Compile) {
  const object = `${unitRoot}/${unitName(compile.object)}.initdb.o`;

  yield* run(
    [
      'emcc',
      ...Toolchain.compileFlags,
      ...compile.flags,
      ...Toolchain.replacedCalls,
      '-c',
      '-o',
      object,
      compile.source,
    ],
    { directory: compile.directory }
  );

  return object;
});

const compileSupport = Effect.fnUntraced(function* (name: string) {
  const object = `${unitRoot}/wyq_${name}.o`;

  yield* run([
    'emcc',
    ...Toolchain.supportFlags,
    `-I${generatedRoot}`,
    `-I${buildRoot}/src/include`,
    `-I${sourceRoot}/src/include`,
    '-c',
    '-o',
    object,
    `${engineRoot}/c/${name}.c`,
  ]);

  return object;
});

const programOf = (log: CommandLog.CommandLog, output: string): CommandLog.Program => {
  const program = log.programs.get(path.resolve(buildRoot, output));

  if (program === undefined) throw new Error(`The makefiles never linked ${output}`);

  return program;
};

const compileOf = (log: CommandLog.CommandLog, object: string): CommandLog.Compile => {
  const compile = log.compiles.get(object);

  if (compile === undefined) throw new Error(`The makefiles never compiled ${object}`);

  return compile;
};

const noFlags: ReadonlyArray<string> = [];

/** Every C file of the server and its modules, with driver.c in place of postgres.c. */
const jobsOf = (log: CommandLog.CommandLog) => {
  const server = programOf(log, 'src/backend/postgres');
  const postgresObject = path.resolve(buildRoot, 'src/backend/tcop/postgres.o');
  const serverJobs = [...server.objects, ...server.libraryObjects].map((object) => {
    const compile = compileOf(log, object);
    const source = object === postgresObject ? `${engineRoot}/c/driver.c` : compile.source;

    return { compile: { ...compile, source }, module: undefined, flags: noFlags };
  });
  const moduleJobs = ModuleTable.modules.flatMap(({ name, directory }) =>
    programOf(log, `${directory}/${name}.so`).objects.map((object) => ({
      compile: compileOf(log, object),
      module: name,
      flags: ModuleTable.renameFlags(name),
    }))
  );

  return [...serverJobs, ...moduleJobs];
};

const buildServer = Effect.fnUntraced(function* (log: CommandLog.CommandLog) {
  const files = yield* FileSystem.FileSystem;
  const jobs = jobsOf(log);
  const units = yield* step(
    `Instrumented ${jobs.length} C files`,
    Effect.forEach(
      jobs,
      ({ compile, module, flags }) =>
        instrumentUnit(compile, [
          `-I${sourceRoot}/src/backend`,
          ...Toolchain.replacedCalls,
          ...Toolchain.replacedServerCalls,
          ...flags,
        ]).pipe(Effect.map((unit) => ({ ...unit, module }))),
      { concurrency: parallelism }
    )
  );
  const ordered = Array.sortBy(Order.mapInput(Order.String, (unit: UnitFiles) => unit.name))(units);
  const bases = new Map<string, number>();
  let siteCount = firstSite;

  for (const { name, unit } of ordered) {
    bases.set(name, siteCount);
    siteCount += unit.siteCount;
  }

  yield* Effect.log(`${siteCount - firstSite} places in the code report to the recorder`);
  yield* files.writeFileString(
    `${generatedRoot}/wyq_sites.h`,
    `#define WYQ_SITE_COUNT ${siteCount}\n`
  );
  yield* files.writeFileString(
    `${generatedRoot}/wyq_modules.h`,
    ModuleTable.moduleTable(
      ModuleTable.modules.map(({ name }) => ({
        name,
        functions: units
          .filter((unit) => unit.module === name)
          .flatMap((unit) => unit.unit.sqlFunctions),
      }))
    )
  );
  yield* files.writeFileString(
    basesFile,
    yield* Schema.encodeEffect(Schema.fromJsonString(Bases))(Object.fromEntries(bases))
  );
  const objects = yield* step(
    'Compiled them',
    Effect.forEach(ordered, (unit) => compileUnit(unit, bases.get(unit.name) ?? 0), {
      concurrency: parallelism,
    })
  );
  const support = yield* Effect.forEach(['trace', 'probes', 'modules', 'shims'], compileSupport, {
    concurrency: parallelism,
  });
  const objectList = `${workRoot}/objects.txt`;

  yield* files.writeFileString(objectList, [...objects, ...support].join('\n'));
  yield* step(
    'Linked the browser module',
    run([
      'emcc',
      ...Toolchain.browserLinkFlags,
      `@${objectList}`,
      '-o',
      `${outputRoot}/postgres.mjs`,
    ])
  );
  yield* step(
    'Linked the same server for the build to run',
    run([
      'emcc',
      ...Toolchain.nodeServerLinkFlags,
      `@${objectList}`,
      '-o',
      `${workRoot}/postgres.cjs`,
    ])
  );
});

const buildInitdb = Effect.fnUntraced(function* (log: CommandLog.CommandLog) {
  const files = yield* FileSystem.FileSystem;
  const program = programOf(log, 'src/bin/initdb/initdb');
  const compileAll = (objects: ReadonlyArray<string>) =>
    Effect.forEach(objects, (object) => compilePlain(compileOf(log, object)), {
      concurrency: parallelism,
    });
  const objects = yield* compileAll(program.objects);
  const libraryObjects = yield* compileAll(program.libraryObjects);
  const library = `${workRoot}/libinitdb.a`;

  yield* files.remove(library, { force: true });
  yield* run(['emar', 'crs', library, ...libraryObjects]);
  yield* run([
    'emcc',
    ...Toolchain.nodeProgramLinkFlags,
    ...objects,
    library,
    `${engineRoot}/c/initdb_shims.c`,
    `${unitRoot}/wyq_shims.o`,
    '-o',
    `${workRoot}/initdb.cjs`,
  ]);
});

const script = (name: string, ...words: ReadonlyArray<string>) =>
  run([process.execPath, `${import.meta.dirname}/${name}.ts`, ...words]);

const build = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  yield* step('Fetched PostgreSQL', fetchSource);
  yield* step('Configured it for WebAssembly', configure);
  const log = yield* step('Learned how its makefiles compile it', captureCommands);

  yield* files.makeDirectory(unitRoot, { recursive: true });
  yield* files.makeDirectory(generatedRoot, { recursive: true });
  yield* files.makeDirectory(outputRoot, { recursive: true });
  yield* buildServer(log);
  yield* step('Built initdb', buildInitdb(log));
  yield* Shop.install;
  yield* Shop.makeShop(`${workRoot}/root/bin`, Shop.shopDirectory);
  yield* step('Packed the shop', Shop.pack);
  yield* step('Mapped sites to source', script('MakeAtlas'));
  yield* step('Drew the map', script('MakeMap'));
});

build.pipe(reportFailure, Effect.provide(NodeServices.layer), NodeRuntime.runMain);
