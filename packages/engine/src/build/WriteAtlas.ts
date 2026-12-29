import { gzipSync } from 'node:zlib';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Cache from 'effect/Cache';
import * as Effect from 'effect/Effect';
import * as Equal from 'effect/Equal';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import type * as CoverageMap from '../instrument/CoverageMap.ts';
import { dist, postgresSource, wasmBuild, wasmObjects } from './Paths.ts';
import { releaseName } from './ReleaseNames.ts';
import { firstSite, type InstrumentedFunction, type NumberedUnit, Unit } from './Unit.ts';

const atlasRoot = `${dist}/atlas`;

const latin1 = new TextDecoder('latin1');

const readSource = Effect.fnUntraced(function* (file: string) {
  const files = yield* FileSystem.FileSystem;
  const isGenerated = !(yield* files.exists(`${postgresSource}/${file}`));
  const bytes = yield* files.readFile(`${isGenerated ? wasmBuild : postgresSource}/${file}`);

  return { isGenerated, bytes, lines: latin1.decode(bytes).split('\n') };
});

const macroUseInFunction = (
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
          : macroUseInFunction(files, mainFile, index);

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

/** Writes which function, line and value each site stands for, given units in the order of their sites. */
export const writeAtlas = Effect.fnUntraced(function* (units: ReadonlyArray<NumberedUnit>) {
  const files = yield* FileSystem.FileSystem;
  const sources = yield* Cache.make({ capacity: Number.POSITIVE_INFINITY, lookup: readSource });
  const indexOfFile = new Map<string, number>();
  const details = new Map<string, Map<string, Atlas.FunctionDetail>>();
  const enums: Record<string, Record<string, string>> = {};

  const ambiguousEnums = new Set<string>();
  const names: Array<string> = [];
  const fileOf: Array<number> = [];
  const lines: Array<number> = [];
  const ends: Array<number> = [];
  const kinds: Array<string> = [];

  for (const { name } of units) {
    const unit = yield* files
      .readFileString(`${wasmObjects}/${name}.json`)
      .pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(Unit))));

    for (const [enumName, values] of Object.entries(unit.enums)) {
      const labels = Object.fromEntries(values.map(([value, label]) => [String(value), label]));
      const known = enums[enumName];

      if (known !== undefined && !Equal.equals(known, labels)) ambiguousEnums.add(enumName);

      enums[enumName] = labels;
    }

    for (const compiled of unit.functions) {
      const entry = { ...compiled, file: releaseName(compiled.file) };
      const { lines: source } = yield* Cache.get(sources, entry.file);
      const detail = detailOf(entry, source);
      let functions = details.get(entry.file);

      if (functions === undefined) {
        functions = new Map();
        details.set(entry.file, functions);
        indexOfFile.set(entry.file, indexOfFile.size);
      }

      functions.set(`${entry.line}:${entry.name}`, detail);
      names.push(entry.name);
      fileOf.push(indexOfFile.get(entry.file) ?? 0);
      lines.push(entry.line);
      ends.push(detail.end);
      kinds.push(entry.siteKinds);
    }
  }

  // SYNC: packages/trace/src/Probe.ts reads these.
  const used = new Set(['NodeTag', 'UpperRelationKind', 'JoinType', 'AggStrategy']);

  for (const functions of details.values()) {
    for (const detail of functions.values()) {
      for (const { enumName } of detail.values) if (enumName !== undefined) used.add(enumName);
    }
  }

  yield* files.remove(atlasRoot, { recursive: true, force: true });
  yield* files.makeDirectory(`${atlasRoot}/files`, { recursive: true });
  yield* files.makeDirectory(`${atlasRoot}/source`, { recursive: true });

  const write = (file: string, content: string | Uint8Array) =>
    files.writeFile(`${atlasRoot}/${file}.gz`, gzipSync(content, { level: 9 }));

  const lineCounts = new Map<string, number>();

  for (const [file, index] of indexOfFile) {
    const { isGenerated, bytes, lines: source } = yield* Cache.get(sources, file);

    const functions = [...(details.get(file)?.values() ?? [])].toSorted(
      (one, other) => one.line - other.line
    );

    lineCounts.set(file, source.at(-1) === '' ? source.length - 1 : source.length);
    yield* write(`source/${index}.txt`, bytes);
    yield* write(
      `files/${index}.json`,
      yield* Schema.encodeEffect(Schema.fromJsonString(Atlas.FileDetail))({
        path: file,
        isGenerated,
        functions,
      })
    );
  }

  const index: Atlas.Index = {
    firstSite,
    files: [...indexOfFile.keys()].map((file) => ({
      path: file,
      lines: lineCounts.get(file) ?? 0,
    })),
    names,
    fileOf,
    lines,
    ends,
    kinds,
    enums: Object.fromEntries(
      Object.entries(enums).filter(([name]) => used.has(name) && !ambiguousEnums.has(name))
    ),
  };

  yield* write('index.json', yield* Schema.encodeEffect(Schema.fromJsonString(Atlas.Index))(index));
});
