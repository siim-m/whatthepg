const wasmExceptions = '-sSUPPORT_LONGJMP=wasm';

const llvmConfigure = [
  '--host=wasm32-unknown-emscripten',
  '--with-template=linux',
  `CFLAGS=-O2 ${wasmExceptions}`,
  `LDFLAGS=${wasmExceptions}`,
];

/** Postgres options that only add libraries a browser can't use. */
const leaveOut = [
  '--without-readline',
  '--without-icu',
  '--without-zlib',
  '--disable-rpath',
  '--with-system-tzdata=/usr/share/zoneinfo',
];

export const configureFlags = [...llvmConfigure, ...leaveOut];

export const compileFlags = ['-O2', wasmExceptions, '-w'];

/** Flags for our own C, matching the dialect that Postgres' makefiles ask for. */
export const supportFlags = [...compileFlags, '-fno-strict-aliasing', '-fwrapv', '-D_GNU_SOURCE'];

/** Turns C into IR that still names variables and marks every source region. */
export const irFlags = [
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
];

const linkFlags = [
  '-O2',
  wasmExceptions,
  '-sALLOW_MEMORY_GROWTH=1',
  '-sINITIAL_MEMORY=67108864',
  '-sSTACK_SIZE=5242880',
  '-sFORCE_FILESYSTEM=1',
];

/** Lets c/shims.c repeat the server's random numbers, and c/driver.c watch how deep calls go. */
const serverLinkFlags = ['pg_strong_random', 'check_stack_depth', 'stack_is_too_deep'].map(
  (name) => `-Wl,--wrap=${name}`
);

/** SYNC: packages/engine/src/runtime/Postgres.ts calls these. */
const browserFunctions = [
  '_main',
  '_malloc',
  '_free',
  '_wtpg_trace_events',
  '_wtpg_trace_event_count',
  '_wtpg_trace_counts',
  '_wtpg_trace_site_count',
];

const browserMethods = ['FS', 'ENV', 'callMain', 'stringToNewUTF8', 'HEAPU8'];

/** Lets a query fail with Postgres' own "out of memory" before it takes a phone's tab down. */
const browserMaxMemory = 768 * 1024 * 1024;

export const browserLinkFlags = [
  ...linkFlags,
  `-sMAXIMUM_MEMORY=${browserMaxMemory}`,
  ...serverLinkFlags,
  '-sMODULARIZE=1',
  '-sEXPORT_ES6=1',
  '-sENVIRONMENT=web,worker,node',
  '-sEXIT_RUNTIME=0',
  '-sINVOKE_RUN=0',
  `-sEXPORTED_FUNCTIONS=${browserFunctions.join(',')}`,
  `-sEXPORTED_RUNTIME_METHODS=${browserMethods.join(',')}`,
];

const nodeFlags = ['-sENVIRONMENT=node', '-sNODERAWFS=1', '-sEXIT_RUNTIME=1'];

/** For the server that the build itself runs under Node.js, on the real file system. */
export const nodeServerLinkFlags = [...linkFlags, ...serverLinkFlags, ...nodeFlags];

export const nodeProgramLinkFlags = [...linkFlags, ...nodeFlags];

const renamed = (names: ReadonlyArray<string>): ReadonlyArray<string> =>
  names.map((name) => `-D${name}=wtpg_${name}`);

/** Points system calls that Emscripten lacks or gets wrong at c/shims.c. */
export const replacedCalls = renamed([
  'getpwuid',
  'shm_open',
  'sem_init',
  'sem_destroy',
  'sem_trywait',
  'sem_wait',
  'sem_post',
]);

/** Calls that only the server may not make; initdb does start other programs. */
export const replacedServerCalls = renamed([
  'dlopen',
  'dlsym',
  'dlclose',
  'dlerror',
  'popen',
  'pclose',
]);
