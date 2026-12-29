import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { instrument } from '../instrument/Instrument.ts';
import { detailOf } from './Detail.ts';
import { postgresSource, wasmBuild } from './Paths.ts';

const [inputIr = '', outputIr = '', unitJson = ''] = process.argv.slice(2);

const sources = new Map<string, ReadonlyArray<string>>();

const sourceLines = (file: string): ReadonlyArray<string> => {
  const known = sources.get(file);

  if (known !== undefined) return known;
  // WARNING: clang counts columns in bytes, and a few files hold Latin-1 letters.
  const lines = existsSync(file) ? readFileSync(file, 'latin1').split('\n') : [];

  sources.set(file, lines);

  return lines;
};

const repositoryPath = (file: string): string => {
  const normal = path.normalize(file);
  const root = [postgresSource, wasmBuild].find((candidate) => normal.startsWith(`${candidate}/`));

  return root === undefined ? normal : normal.slice(root.length + 1);
};

const ir = readFileSync(inputIr, 'utf8');

const unit = instrument(ir, {
  detailOf: (file, functionName) => detailOf(repositoryPath(file), functionName),
  sourceLines,
  probes: new Map([
    ['add_path', { before: true, after: true }],
    ['build_simple_rel', { before: false, after: true }],
    ['fetch_upper_rel', { before: false, after: true }],
    ['set_cheapest', { before: false, after: true }],
  ]),
});

writeFileSync(outputIr, unit.ir);

writeFileSync(
  unitJson,
  JSON.stringify({
    siteCount: unit.siteCount,
    functions: unit.functions.map((entry) => ({ ...entry, file: repositoryPath(entry.file) })),
    enums: Object.fromEntries(unit.enums),
    sqlFunctions: [...ir.matchAll(/^define .*@pg_finfo_(\w+)\(/gmu)].map((match) => match[1]),
  })
);
