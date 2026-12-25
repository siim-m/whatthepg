import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { gzipSync } from 'node:zlib';
import type * as Atlas from '@wyq/trace/Atlas';
import type * as CoverageMap from '../instrument/CoverageMap.ts';
import { basesFile, buildRoot, outputRoot, sourceRoot, unitRoot } from './Paths.ts';
import { firstSite } from './Sites.ts';
import type { InstrumentedFunction, Unit } from './Unit.ts';

const atlasRoot = `${outputRoot}/atlas`;

// SYNC: Postgres' configure links these files of the release into the build under other names.
const releaseNames = new Map([
  ['src/backend/port/pg_sema.c', 'src/backend/port/posix_sema.c'],
  ['src/backend/port/pg_shmem.c', 'src/backend/port/sysv_shmem.c'],
]);

const isGenerated = (file: string): boolean => !existsSync(`${sourceRoot}/${file}`);

const readSource = (file: string): string =>
  readFileSync(`${isGenerated(file) ? buildRoot : sourceRoot}/${file}`, 'latin1');

/** Where a macro is used in the function's own text, for a branch inside the macro. */
const useOf = (
  files: InstrumentedFunction['coverage']['files'],
  mainFile: number,
  file: number
): readonly [number, number, number, number] | undefined => {
  let current = file;

  for (let step = 0; step < files.length; step += 1) {
    const holder = files.findIndex((candidate) =>
      candidate.regions.some((region) => region.expandedFile === current)
    );
    const use = files[holder]?.regions.find((region) => region.expandedFile === current);

    if (use === undefined) return undefined;

    if (holder === mainFile) {
      return [use.start.line, use.start.column, use.end.line, use.end.column];
    }

    current = holder;
  }

  return undefined;
};

type RegionEntry = InstrumentedFunction['coverage']['files'][number]['regions'][number];

// WARNING: after `if (x)` clang gives only the innermost layer of a macro the branch's own count.
const countOf = (
  files: InstrumentedFunction['coverage']['files'],
  region: RegionEntry
): CoverageMap.Count => {
  const inside = region.expandedFile === undefined ? undefined : files[region.expandedFile];
  const first = inside?.regions.find(({ kind }) => kind === 'Code' || kind === 'Expansion');

  if (inside === undefined || first === undefined) return region.count;

  const deeper = inside.regions.find(
    ({ kind, start }) =>
      kind === 'Expansion' && start.line === first.start.line && start.column === first.start.column
  );

  return deeper === undefined ? first.count : countOf(files, deeper);
};

// WARNING: clang's region for a macro ends at its name, though the arguments run or don't along with it.
const endOfArguments = (
  lines: ReadonlyArray<string>,
  end: CoverageMap.Position
): CoverageMap.Position => {
  let depth = 0;

  for (let line = end.line; line <= lines.length; line += 1) {
    const text = lines[line - 1] ?? '';

    for (let at = line === end.line ? end.column - 1 : 0; at < text.length; at += 1) {
      if (depth === 0 && text[at] !== '(') return end;

      if (text[at] === '(') depth += 1;
      else if (text[at] === ')') {
        depth -= 1;

        if (depth === 0) return { line, column: at + 2 };
      }
    }

    if (depth === 0) return end;
  }

  return end;
};

const detailOf = (
  entry: InstrumentedFunction,
  lines: ReadonlyArray<string>
): Atlas.FunctionDetail => {
  const { files, mainFile } = entry.coverage;
  const main = files[mainFile];
  const regions = (main?.regions ?? []).map((region): Atlas.FunctionDetail['regions'][number] => {
    const end = region.kind === 'Expansion' ? endOfArguments(lines, region.end) : region.end;
    return [
      region.kind === 'Expansion' ? 'Code' : region.kind,
      region.start.line,
      region.start.column,
      end.line,
      end.column,
      countOf(files, region),
    ];
  });
  const branches = files.flatMap((file, index) =>
    file.branches.flatMap((branch): ReadonlyArray<Atlas.FunctionDetail['branches'][number]> => {
      const place =
        index === mainFile
          ? ([branch.start.line, branch.start.column, branch.end.line, branch.end.column] as const)
          : useOf(files, mainFile, index);

      return place === undefined ? [] : [[...place, branch.whenTrue, branch.whenFalse]];
    })
  );

  return {
    name: entry.name,
    line: entry.line,
    end: Math.max(entry.line, ...regions.map((region) => region[3])),
    regions,
    branches,
    values: entry.values,
    comparisons: entry.comparisons,
  };
};

const openFiles = new Map<string, ReadonlyArray<string>>();

const linesOf = (file: string): ReadonlyArray<string> => {
  const lines = openFiles.get(file) ?? readSource(file).split('\n');

  openFiles.set(file, lines);

  return lines;
};

const bases: Record<string, number> = JSON.parse(readFileSync(basesFile, 'utf8'));

const files = new Map<string, number>();
const details = new Map<string, Map<string, Atlas.FunctionDetail>>();
const enums: Record<string, Record<string, string>> = {};
/** Names that several files give to enums of their own, such as those that bison writes. */
const ambiguousEnums = new Set<string>();
const names: Array<string> = [];
const fileOf: Array<number> = [];
const lines: Array<number> = [];
const ends: Array<number> = [];
const kinds: Array<string> = [];

for (const [name] of Object.entries(bases).toSorted(([, one], [, other]) => one - other)) {
  const unit: Unit = JSON.parse(readFileSync(`${unitRoot}/${name}.json`, 'utf8'));

  for (const [enumName, values] of Object.entries(unit.enums)) {
    const labels = Object.fromEntries(values.map(([value, label]) => [String(value), label]));
    const known = enums[enumName];

    if (known !== undefined && !isDeepStrictEqual(known, labels)) ambiguousEnums.add(enumName);

    enums[enumName] = labels;
  }

  for (const compiled of unit.functions) {
    const entry = { ...compiled, file: releaseNames.get(compiled.file) ?? compiled.file };
    const detail = detailOf(entry, linesOf(entry.file));
    let functions = details.get(entry.file);

    if (functions === undefined) {
      functions = new Map();
      details.set(entry.file, functions);
      files.set(entry.file, files.size);
    }

    functions.set(`${entry.line}:${entry.name}`, detail);
    names.push(entry.name);
    fileOf.push(files.get(entry.file) ?? 0);
    lines.push(entry.line);
    ends.push(detail.end);
    kinds.push(entry.siteKinds);
  }
}

/** SYNC: packages/trace/src/Probe.ts reads these. */
const used = new Set(['NodeTag', 'UpperRelationKind', 'JoinType', 'AggStrategy']);

for (const functions of details.values()) {
  for (const detail of functions.values()) {
    for (const { enumName } of detail.values) if (enumName !== undefined) used.add(enumName);
  }
}

rmSync(atlasRoot, { recursive: true, force: true });
mkdirSync(`${atlasRoot}/files`, { recursive: true });
mkdirSync(`${atlasRoot}/source`, { recursive: true });

const write = (file: string, content: string | Uint8Array): void => {
  writeFileSync(`${atlasRoot}/${file}.gz`, gzipSync(content, { level: 9 }));
};

const lineCounts = new Map<string, number>();

for (const [file, index] of files) {
  const source = readSource(file);
  const functions = [...(details.get(file)?.values() ?? [])].toSorted(
    (one, other) => one.line - other.line
  );

  lineCounts.set(file, source.replace(/\n$/u, '').split('\n').length);
  write(`source/${index}.txt`, Buffer.from(source, 'latin1'));
  write(
    `files/${index}.json`,
    JSON.stringify({ path: file, isGenerated: isGenerated(file), functions })
  );
}

const index: Atlas.Index = {
  firstSite,
  files: [...files.keys()].map((file) => ({ path: file, lines: lineCounts.get(file) ?? 0 })),
  names,
  fileOf,
  lines,
  ends,
  kinds,
  enums: Object.fromEntries(
    Object.entries(enums).filter(([name]) => used.has(name) && !ambiguousEnums.has(name))
  ),
};

write('index.json', JSON.stringify(index));
console.log(`${names.length} functions in ${files.size} files`);
