import * as Schema from 'effect/Schema';

/** The instrumented server running in this thread, in a browser or in Node.js. */
export interface Postgres {
  /** Runs SQL as one simple-protocol message. */
  readonly run: (sql: string, options?: RunOptions) => Result;
  /** Takes a script apart as Postgres' own parser does. */
  readonly split: (script: string) => ReadonlyArray<Statement>;
  /** How many bytes it holds on to, in its heap, which never gets smaller again, and in its files. */
  readonly memory: () => number;
}

export interface Statement {
  readonly sql: string;
  /** Whether running it again changes nothing and gives the same, so that it can warm caches up. */
  readonly isRepeatable: boolean;
}

export interface RunOptions {
  /** Whether to record a trace. Rows and pages are counted for each plan node either way. */
  readonly recorded: boolean;
}

export interface Result {
  /** Messages of Postgres' wire protocol. */
  readonly reply: Uint8Array;
  /** EXPLAIN (ANALYZE, FORMAT JSON) output of each statement that ran a plan. */
  readonly plans: ReadonlyArray<string>;
  readonly words: Uint32Array;
  readonly counts: Uint32Array;
  readonly milliseconds: number;
  /** Whether it wrote anything, be it from inside a function. */
  readonly wrote: boolean;
}

interface Attributes {
  readonly uid: number;
  readonly gid: number;
}

interface FileNode {
  readonly id: number;
  /** SYNC: MEMFS keeps a file's bytes here, a directory's entries, and nothing for a link. */
  readonly contents?: Uint8Array | Readonly<Record<string, FileNode>>;
}

interface NodeOperations {
  getattr: (node: FileNode) => Attributes;
}

/** The parts of Emscripten's module object that this file uses. */
export interface Module {
  readonly FS: {
    readonly mkdirTree: (path: string) => void;
    readonly writeFile: (path: string, data: Uint8Array | string) => void;
    readonly chmod: (path: string, mode: number) => void;
    readonly unlink: (path: string) => void;
    readonly lookupPath: (path: string) => {
      readonly node: FileNode & { node_ops: NodeOperations };
    };
  };
  readonly ENV: Record<string, string>;
  readonly HEAPU8: Uint8Array;
  readonly callMain: (words: ReadonlyArray<string>) => number;
  readonly stringToNewUTF8: (text: string) => number;
  readonly _free: (address: number) => void;
  readonly _wtpg_run: (sql: number, flags: number) => void;
  readonly _wtpg_split: (sql: number) => void;
  readonly _wtpg_statements: () => number;
  readonly _wtpg_statements_length: () => number;
  readonly _wtpg_wrote: () => number;
  readonly _wtpg_reply: () => number;
  readonly _wtpg_reply_length: () => number;
  readonly _wtpg_plans: () => number;
  readonly _wtpg_plans_length: () => number;
  readonly _wtpg_trace_events: () => number;
  readonly _wtpg_trace_event_count: () => number;
  readonly _wtpg_trace_counts: () => number;
  readonly _wtpg_trace_site_count: () => number;
}

export interface ModuleOptions {
  readonly thisProgram: string;
  readonly preRun: ReadonlyArray<(module: Module) => void>;
  readonly print: (line: string) => void;
  readonly printErr: (line: string) => void;
  readonly instantiateWasm?: (
    imports: WebAssembly.Imports,
    receive: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void
  ) => object;
}

export type CreateModule = (options: ModuleOptions) => Promise<Module>;

export interface File {
  readonly path: string;
  readonly mode: number;
  /** Undefined for a directory. */
  readonly data: Uint8Array | undefined;
}

/** SYNC: packages/engine/c/driver.c defines these flags. */
const flag = { recorded: 1, countingRows: 2 } as const;

/** SYNC: packages/engine/c/shims.c gives the server process this user. */
const postgresUser = { uid: 1000, gid: 1000 };

const planSeparator = '\u001E';

/** How the server is configured, in the browser and in the check against gcov. */
export const settings = {
  shared_buffers: '16MB',
  max_connections: '8',
  fsync: 'off',
  full_page_writes: 'off',
  io_method: 'sync',
  autovacuum: 'off',
  max_parallel_workers_per_gather: '0',
  jit: 'off',
  statement_timeout: '20s',
  log_min_messages: 'fatal',
};

/** Makes ANALYZE sample the same rows every time; see c/shims.c. */
export const seed = '19';

// SYNC: telling_functions in c/driver.c names others that change something without a transaction id to show for it.
const quietChanges =
  /\b(?:setseed|pg_(?:try_)?advisory_|pg_(?:create|copy|drop|switch|backup)_|pg_replication_slot_advance|pg_stat_reset)/iu;

const decoder = new TextDecoder();

const encoder = new TextEncoder();

/** SYNC: wtpg_split() in packages/engine/c/driver.c writes these. */
const Statements = Schema.fromJsonString(
  Schema.Array(Schema.Tuple([Schema.Int, Schema.Int, Schema.Boolean]))
);

const makePostgresOwnFiles = (module: Module): void => {
  module.FS.mkdirTree('/pg');
  module.FS.writeFile('/pg/owner', '');

  for (const path of ['/pg', '/pg/owner']) {
    const operations = module.FS.lookupPath(path).node.node_ops;
    const getattr = operations.getattr;

    operations.getattr = (node) => ({ ...getattr(node), ...postgresUser });
  }

  module.FS.unlink('/pg/owner');
};

// WARNING: files are not in the heap. The log of every write is among them, and one lone server never clears it out.
const fileBytes = ({ contents = {} }: FileNode): number =>
  contents instanceof Uint8Array
    ? contents.byteLength
    : Object.values(contents).reduce((total, file) => total + fileBytes(file), 0);

const start = (module: Module, files: Iterable<File>): void => {
  makePostgresOwnFiles(module);

  for (const { path, mode, data } of files) {
    if (data === undefined) module.FS.mkdirTree(path);
    else module.FS.writeFile(path, data);

    module.FS.chmod(path, mode);
  }

  module.callMain([
    '--single',
    '-D',
    '/pg/data',
    ...Object.entries(settings).flatMap(([name, value]) => ['-c', `${name}=${value}`]),
    'postgres',
  ]);
};

/** Starts the server on `files`, which hold the data directory at /pg/data and the rest at /pg. */
export const boot = async (
  createModule: CreateModule,
  files: Iterable<File>,
  options: Pick<ModuleOptions, 'instantiateWasm'> & { readonly onLog?: (line: string) => void } = {}
): Promise<Postgres> => {
  const { onLog = () => undefined, ...passed } = options;

  const module = await createModule({
    ...passed,
    thisProgram: '/pg/bin/postgres',
    print: onLog,
    printErr: onLog,
    preRun: [
      ({ ENV }) => {
        ENV['WTPG_SERVE'] = '1';
        ENV['WTPG_SEED'] = seed;
      },
    ],
  });

  start(module, files);

  const bytes = (address: number, length: number): Uint8Array =>
    module.HEAPU8.slice(address, address + length);

  const words = (address: number, count: number): Uint32Array =>
    new Uint32Array(bytes(address, count * 4).buffer);

  return {
    memory: () => module.HEAPU8.byteLength + fileBytes(module.FS.lookupPath('/').node),
    split: (script) => {
      const address = module.stringToNewUTF8(script);

      module._wtpg_split(address);
      module._free(address);

      const text = encoder.encode(script);

      const statements = Schema.decodeSync(Statements)(
        `[${decoder.decode(bytes(module._wtpg_statements(), module._wtpg_statements_length()))}]`
      );

      return statements.map(([start, length, isRepeatable]) => {
        const sql = decoder
          .decode(text.subarray(start, length === 0 ? undefined : start + length))
          .trim();

        return { sql, isRepeatable: isRepeatable && !quietChanges.test(sql) };
      });
    },
    run: (sql, { recorded } = { recorded: false }) => {
      const address = module.stringToNewUTF8(sql);
      const startedAt = performance.now();

      module._wtpg_run(address, flag.countingRows | (recorded ? flag.recorded : 0));
      const milliseconds = performance.now() - startedAt;

      module._free(address);

      return {
        milliseconds,
        wrote: module._wtpg_wrote() !== 0,
        reply: bytes(module._wtpg_reply(), module._wtpg_reply_length()),
        plans: decoder
          .decode(bytes(module._wtpg_plans(), module._wtpg_plans_length()))
          .split(planSeparator)
          .filter((plan) => plan !== ''),
        words: recorded
          ? words(module._wtpg_trace_events(), module._wtpg_trace_event_count())
          : new Uint32Array(),
        counts: recorded
          ? words(module._wtpg_trace_counts(), module._wtpg_trace_site_count())
          : new Uint32Array(),
      };
    },
  };
};
