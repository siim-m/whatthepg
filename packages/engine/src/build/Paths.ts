import { posix as path } from 'node:path';

export const engineRoot = path.resolve(import.meta.dirname, '../..');

/** Everything that can be thrown away and built again. */
export const workRoot = `${engineRoot}/.work`;

export const sourceRoot = `${workRoot}/postgres-source`;

/** What the site and the tools read. */
export const outputRoot = `${engineRoot}/dist`;

export const buildRoot = `${workRoot}/build`;

export const unitRoot = `${workRoot}/units`;

export const generatedRoot = `${workRoot}/generated`;

/** An installed Postgres as its programs expect to find it, next to `bin`. */
export const installRoot = `${workRoot}/root`;

export const basesFile = `${workRoot}/bases.json`;
