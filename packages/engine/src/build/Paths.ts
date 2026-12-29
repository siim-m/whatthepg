import { posix as path } from 'node:path';

export const engineRoot = path.resolve(import.meta.dirname, '../..');

/** What the site and the tools read. */
export const dist = `${engineRoot}/dist`;

/** Everything that can be thrown away and built again. */
export const workRoot = `${engineRoot}/.work`;

export const postgresSource = `${workRoot}/postgres-source`;

/** The makefiles and generated C that Postgres' configure and make leave for a WebAssembly build. */
export const wasmBuild = `${workRoot}/wasm-build`;

export const wasmObjects = `${workRoot}/wasm-objects`;

export const generatedHeaders = `${workRoot}/generated-headers`;

/** The WebAssembly Postgres laid out as its programs expect to find it, next to `bin`. */
export const wasmInstall = `${workRoot}/wasm-install`;

/** The number of the first recorded place in each C file. */
export const siteBasesFile = `${workRoot}/site-bases.json`;
