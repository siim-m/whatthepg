import { availableParallelism } from 'node:os';
import { posix as path } from 'node:path';
import * as Array from 'effect/Array';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Order from 'effect/Order';
import * as Schema from 'effect/Schema';
import type * as CommandLog from './CommandLog.ts';
import * as ModuleTable from './ModuleTable.ts';
import {
  dist,
  engineRoot,
  generatedHeaders,
  postgresSource,
  siteBasesFile,
  wasmBuild,
  wasmObjects,
  workRoot,
} from './Paths.ts';
import { run, step } from './Run.ts';
import { firstSite } from './Sites.ts';
import { SiteBases, Unit } from './Unit.ts';

const compileFlags = ['-O2', '-sSUPPORT_LONGJMP=wasm', '-w'];

const linkFlags = [
  '-O2',
  '-sSUPPORT_LONGJMP=wasm',
  '-sALLOW_MEMORY_GROWTH=1',
  '-sINITIAL_MEMORY=67108864',
  '-sSTACK_SIZE=5242880',
  '-sFORCE_FILESYSTEM=1',
];

const nodeProgramLinkFlags = ['-sENVIRONMENT=node', '-sNODERAWFS=1', '-sEXIT_RUNTIME=1'];

// SYNC: c/shims.c defines these wtpg_ functions, for system calls that Emscripten lacks or gets wrong.
const systemCallFlags = [
  '-Dgetpwuid=wtpg_getpwuid',
  '-Dshm_open=wtpg_shm_open',
  '-Dsem_init=wtpg_sem_init',
  '-Dsem_destroy=wtpg_sem_destroy',
  '-Dsem_trywait=wtpg_sem_trywait',
  '-Dsem_wait=wtpg_sem_wait',
  '-Dsem_post=wtpg_sem_post',
];

const inParallel = { concurrency: availableParallelism() };

const flatName = (object: string): string =>
  path.relative(wasmBuild, object).replaceAll('/', '__').replace(/\.o$/u, '');

const programOf = (log: CommandLog.CommandLog, output: string): CommandLog.Program => {
  const program = log.programs.get(path.resolve(wasmBuild, output));

  if (program === undefined) throw new Error(`The makefiles never linked ${output}`);

  return program;
};

const compileOf = (log: CommandLog.CommandLog, object: string): CommandLog.Compile => {
  const compile = log.compiles.get(object);

  if (compile === undefined) throw new Error(`The makefiles never compiled ${object}`);

  return compile;
};

const serverFilesOf = (log: CommandLog.CommandLog) => {
  const server = programOf(log, 'src/backend/postgres');
  const postgresObject = path.resolve(wasmBuild, 'src/backend/tcop/postgres.o');

  const serverFiles = [...server.objects, ...server.libraryObjects].map((object) => {
    const compile = compileOf(log, object);
    const source = object === postgresObject ? `${engineRoot}/c/driver.c` : compile.source;

    return { compile: { ...compile, source }, module: undefined };
  });

  const moduleFiles = ModuleTable.modules.flatMap(({ name, directory }) =>
    programOf(log, `${directory}/${name}.so`).objects.map((object) => ({
      compile: compileOf(log, object),
      module: name,
    }))
  );

  return [...serverFiles, ...moduleFiles];
};

type ServerFile = ReturnType<typeof serverFilesOf>[number];

const instrument = Effect.fnUntraced(function* ({ compile, module }: ServerFile) {
  const files = yield* FileSystem.FileSystem;
  const name = flatName(compile.object);
  const base = `${wasmObjects}/${name}`;

  yield* run(
    [
      'emcc',
      ...compileFlags,
      ...compile.flags,
      `-I${postgresSource}/src/backend`,
      ...systemCallFlags,
      '-Ddlopen=wtpg_dlopen',
      '-Ddlsym=wtpg_dlsym',
      '-Ddlclose=wtpg_dlclose',
      '-Ddlerror=wtpg_dlerror',
      '-Dpopen=wtpg_popen',
      '-Dpclose=wtpg_pclose',
      ...(module === undefined ? [] : ModuleTable.renameFlags(module)),
      '-fprofile-instr-generate',
      '-fcoverage-mapping',
      '-mllvm',
      '-enable-name-compression=false',
      '-Xclang',
      '-disable-llvm-passes',
      '-fno-discard-value-names',
      '-g',
      '-S',
      '-emit-llvm',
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
  ]);
  yield* files.remove(`${base}.ll`);

  const unit = yield* files
    .readFileString(`${base}.json`)
    .pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(Unit))));

  return { name, module, unit };
});

type InstrumentedFile = Effect.Success<ReturnType<typeof instrument>>;

const numberSites = (instrumented: ReadonlyArray<InstrumentedFile>) => {
  let next = firstSite;

  const numbered = instrumented.map((file) => {
    const base = next;

    next += file.unit.siteCount;

    return { ...file, base };
  });

  return { numbered, siteCount: next };
};

// SYNC: c/trace.c and c/modules.c include these headers, and MakeAtlas.ts reads the bases.
const writeGeneratedFiles = Effect.fnUntraced(function* (
  numbered: ReturnType<typeof numberSites>['numbered'],
  siteCount: number
) {
  const files = yield* FileSystem.FileSystem;

  yield* files.writeFileString(
    `${generatedHeaders}/wtpg_sites.h`,
    `#define WTPG_SITE_COUNT ${siteCount}\n`
  );
  yield* files.writeFileString(
    `${generatedHeaders}/wtpg_modules.h`,
    ModuleTable.moduleTable(
      ModuleTable.modules.map(({ name }) => ({
        name,
        functions: numbered
          .filter(({ module }) => module === name)
          .flatMap(({ unit }) => unit.sqlFunctions),
      }))
    )
  );
  yield* files.writeFileString(
    siteBasesFile,
    yield* Schema.encodeEffect(SiteBases)(
      Object.fromEntries(numbered.map(({ name, base }) => [name, base]))
    )
  );
});

const compileInstrumented = Effect.fnUntraced(function* (name: string, base: number) {
  const files = yield* FileSystem.FileSystem;
  const stem = `${wasmObjects}/${name}`;
  const ir = yield* files.readFileString(`${stem}.sites.ll`);

  yield* files.writeFileString(
    `${stem}.final.ll`,
    ir.replaceAll(/wtpg:(\d+)/gu, (_, site: string) => String(base + Number(site)))
  );
  yield* run(['emcc', ...compileFlags, '-c', '-o', `${stem}.o`, `${stem}.final.ll`]);
  yield* files.remove(`${stem}.final.ll`);
  yield* files.remove(`${stem}.sites.ll`);

  return `${stem}.o`;
});

const compileOwnC = Effect.fnUntraced(function* (name: string) {
  const object = `${wasmObjects}/wtpg_${name}.o`;

  yield* run(
    [
      'emcc',
      ...compileFlags,
      '-fno-strict-aliasing',
      '-fwrapv',
      '-D_GNU_SOURCE',
      `-I${generatedHeaders}`,
      `-I${wasmBuild}/src/include`,
      `-I${postgresSource}/src/include`,
      '-c',
      '-o',
      object,
      `${engineRoot}/c/${name}.c`,
    ],
    { isLogged: true }
  );

  return object;
});

const linkServer = Effect.fnUntraced(function* (objects: ReadonlyArray<string>) {
  const files = yield* FileSystem.FileSystem;
  const objectList = `${workRoot}/objects.txt`;

  // SYNC: c/shims.c and c/driver.c define the __wrap_ versions of these.
  const wrappedFunctions = [
    '-Wl,--wrap=pg_strong_random',
    '-Wl,--wrap=check_stack_depth',
    '-Wl,--wrap=stack_is_too_deep',
  ];

  yield* files.writeFileString(objectList, objects.join('\n'));
  yield* step(
    'Linked the browser module',
    run(
      [
        'emcc',
        ...linkFlags,
        // WARNING: with more than 768 MB, a query can take a phone's tab down before Postgres reports "out of memory".
        '-sMAXIMUM_MEMORY=805306368',
        ...wrappedFunctions,
        '-sMODULARIZE=1',
        '-sEXPORT_ES6=1',
        '-sENVIRONMENT=web,worker,node',
        '-sEXIT_RUNTIME=0',
        '-sINVOKE_RUN=0',
        // SYNC: packages/engine/src/runtime/Postgres.ts calls these.
        '-sEXPORTED_FUNCTIONS=_main,_malloc,_free,_wtpg_trace_events,_wtpg_trace_event_count,_wtpg_trace_counts,_wtpg_trace_site_count',
        '-sEXPORTED_RUNTIME_METHODS=FS,ENV,callMain,stringToNewUTF8,HEAPU8',
        `@${objectList}`,
        '-o',
        `${dist}/postgres.mjs`,
      ],
      { isLogged: true }
    )
  );
  yield* step(
    'Linked the same server for the build to run',
    run(
      [
        'emcc',
        ...linkFlags,
        ...wrappedFunctions,
        ...nodeProgramLinkFlags,
        `@${objectList}`,
        '-o',
        `${workRoot}/postgres.cjs`,
      ],
      { isLogged: true }
    )
  );
});

export const compileServer = Effect.fnUntraced(function* (log: CommandLog.CommandLog) {
  const serverFiles = serverFilesOf(log);

  const instrumented = yield* step(
    `Instrumented ${serverFiles.length} C files`,
    Effect.forEach(serverFiles, instrument, inParallel)
  );

  // WARNING: the order decides the numbers, so it can't depend on the order that make happened to use.
  const { numbered, siteCount } = numberSites(
    Array.sortBy(Order.mapInput(Order.String, ({ name }: InstrumentedFile) => name))(instrumented)
  );

  yield* Effect.log(`${siteCount - firstSite} places in the code report to the recorder`);
  yield* writeGeneratedFiles(numbered, siteCount);

  const objects = yield* step(
    'Compiled them',
    Effect.forEach(numbered, ({ name, base }) => compileInstrumented(name, base), inParallel)
  );

  const ownObjects = yield* Effect.forEach(
    ['trace', 'probes', 'modules', 'shims'],
    compileOwnC,
    inParallel
  );

  yield* linkServer([...objects, ...ownObjects]);
});

const compileForInitdb = Effect.fnUntraced(function* (compile: CommandLog.Compile) {
  const object = `${wasmObjects}/${flatName(compile.object)}.initdb.o`;

  yield* run(
    [
      'emcc',
      ...compileFlags,
      ...compile.flags,
      ...systemCallFlags,
      '-c',
      '-o',
      object,
      compile.source,
    ],
    { directory: compile.directory }
  );

  return object;
});

/** Compiles Postgres' own initdb, the program that creates a database. */
export const compileInitdb = Effect.fnUntraced(function* (log: CommandLog.CommandLog) {
  const files = yield* FileSystem.FileSystem;
  const initdb = programOf(log, 'src/bin/initdb/initdb');

  const compileAll = (objects: ReadonlyArray<string>) =>
    Effect.forEach(objects, (object) => compileForInitdb(compileOf(log, object)), inParallel);

  const objects = yield* compileAll(initdb.objects);
  const libraryObjects = yield* compileAll(initdb.libraryObjects);
  const library = `${workRoot}/libinitdb.a`;

  yield* files.remove(library, { force: true });
  yield* run(['emar', 'crs', library, ...libraryObjects]);
  yield* run(
    [
      'emcc',
      ...linkFlags,
      ...nodeProgramLinkFlags,
      ...objects,
      library,
      `${engineRoot}/c/initdb_shims.c`,
      `${wasmObjects}/wtpg_shims.o`,
      '-o',
      `${workRoot}/initdb.cjs`,
    ],
    { isLogged: true }
  );
});
