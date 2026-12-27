import type * as Site from '@whatthepg/trace/Site';
import * as CoverageMap from './CoverageMap.ts';
import * as DebugInfo from './DebugInfo.ts';

/** How much of a function the trace records. */
export type Detail = 'Everything' | 'Regions' | 'Nothing';

export interface Options {
  readonly detailOf: (file: string, functionName: string) => Detail;
  /** The source text of a file by its absolute path, split in lines. */
  readonly sourceLines: (file: string) => ReadonlyArray<string>;
  /** Postgres functions that a probe in c/probes.c watches. */
  readonly probes: ReadonlyMap<string, { readonly before: boolean; readonly after: boolean }>;
}

export interface InstrumentedFunction {
  readonly name: string;
  readonly file: string;
  readonly line: number;
  readonly coverage: CoverageMap.FunctionCoverage;
  /** One letter per site, as `Site.kinds` lists them. */
  readonly siteKinds: string;
  readonly values: ReadonlyArray<ValueSite>;
  readonly comparisons: ReadonlyArray<ComparisonSite>;
}

export interface ValueSite {
  readonly site: number;
  readonly name: string;
  readonly type: string;
  readonly enumName: string | undefined;
  readonly line: number;
  readonly column: number;
  readonly isParameter: boolean;
}

export interface ComparisonSite {
  readonly site: number;
  readonly line: number;
  readonly column: number;
}

export interface Unit {
  /** The rewritten IR. Each site reads `wtpg:<n>`, counted from the unit's first site. */
  readonly ir: string;
  readonly siteCount: number;
  readonly functions: ReadonlyArray<InstrumentedFunction>;
  readonly enums: ReadonlyMap<string, ReadonlyArray<readonly [number, string]>>;
}

const declarations = [
  'declare void @wtpg_enter(i32)',
  'declare void @wtpg_region(i32)',
  'declare void @wtpg_region_if(i32, i64)',
  'declare void @wtpg_exit(i32)',
  'declare void @wtpg_exit_i32(i32, i32)',
  'declare void @wtpg_exit_i64(i32, i64)',
  'declare void @wtpg_exit_f64(i32, double)',
  'declare void @wtpg_value_i32(i32, i32)',
  'declare void @wtpg_value_i64(i32, i64)',
  'declare void @wtpg_value_f64(i32, double)',
  'declare void @wtpg_compare_i32(i32, i32, i32)',
  'declare void @wtpg_compare_i64(i32, i64, i64)',
  'declare void @wtpg_compare_f64(i32, double, double)',
  'declare i32 @wtpg_depth()',
  'declare void @wtpg_setjmp(i32, i32)',
];

const incrementPattern =
  /^ {2}call void @llvm\.instrprof\.increment(\.step)?\(ptr @(?:"([^"]+)"|([^,]+)), i64 -?\d+, i32 (\d+), i32 (\d+)(?:, i64 ([^)]+))?\)/u;

const allocaPattern = /^ {2}(%[^ ]+) = alloca ([a-z0-9]+), /u;

const storePattern = /^ {2}store ([a-z0-9]+) ([^,]+), ptr (%[^,]+), align \d+(?:, !dbg !(\d+))?/u;

const comparePattern =
  /^ {2}(%[^ ]+) = ([if])cmp (?:[a-z]+ )*?(eq|ne|[us][gl][te]|o[a-z]{2}|u[a-z]{2}|ord|uno) (i8|i16|i32|i64|float|double) ([^,]+), ([^,]+), !dbg !(\d+)/u;

const loadPattern = /^ {2}(%[^ ]+) = load [a-z0-9]+, ptr (%[^,]+),/u;

const memberPattern = /^ {2}(%([^ ]+)) = getelementptr inbounds nuw i8, ptr (%[^,]+), i32 (\d+)/u;

const elementPattern =
  /^ {2}(%(arrayidx|arraydecay|incdec\.ptr|add\.ptr)\d*) = getelementptr .*?, ptr (%[^,]+), /u;

const storeBits = new Map([
  ['i8', 8],
  ['i16', 16],
  ['i32', 32],
  ['i64', 64],
  ['float', 32],
  ['double', 64],
]);

const switchPattern = /^ {2}switch (i8|i16|i32) ([^,]+), label /u;

const returnPattern = /^ {2}ret (?:void|([a-z0-9]+) ([^,]+)|.+)(?:, !dbg !\d+)?$/u;

const setjmpPattern = /^ {2}(%[^ ]+) = call i32 @_*(?:sig)?setjmp\(/u;

const declarePattern = /^ {4}#dbg_declare\(ptr (%[^,]+), !(\d+),/u;

const profileNamePattern = /^@("?__profn_[^ ]+) = .* c"([^"]*)"/u;

const assignmentOperators = [
  '=',
  '+=',
  '-=',
  '*=',
  '/=',
  '|=',
  '&=',
  '^=',
  '%=',
  '++',
  '--',
  '<<=',
  '>>=',
];

const maxTargetLength = 56;

const exitKinds = {
  i32: { signed: 'X', unsigned: 'W' },
  i64: { signed: 'Y', unsigned: 'V' },
  f64: { signed: 'Z', unsigned: 'Z' },
} as const;

const valueKinds = {
  i32: { signed: 'i', unsigned: 'u' },
  i64: { signed: 'I', unsigned: 'U' },
  f64: { signed: 'd', unsigned: 'd' },
} as const;

const comparisonKinds = {
  i32: { signed: 'c', unsigned: 'k' },
  i64: { signed: 'C', unsigned: 'K' },
  f64: { signed: 'D', unsigned: 'D' },
} as const;

const signOf = (isUnsigned: boolean | undefined) => (isUnsigned === true ? 'unsigned' : 'signed');

const splitTopLevel = (text: string): ReadonlyArray<string> => {
  const parts: Array<string> = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === '(' || character === '<' || character === '{') depth += 1;
    else if (character === ')' || character === '>' || character === '}') depth -= 1;
    else if (character === ',' && depth === 0) {
      parts.push(text.slice(start, index).trim());
      start = index + 1;
    }
  }

  const last = text.slice(start).trim();

  if (last !== '') parts.push(last);

  return parts;
};

const closingParenthesis = (text: string, open: number): number => {
  let depth = 0;

  for (let index = open; index < text.length; index += 1) {
    if (text[index] === '(') depth += 1;
    else if (text[index] === ')') {
      depth -= 1;

      if (depth === 0) return index;
    }
  }

  return text.length;
};

const parametersOf = (define: string): ReadonlyArray<string> => {
  const open = define.indexOf('(', define.indexOf('@'));

  return splitTopLevel(define.slice(open + 1, closingParenthesis(define, open)))
    .filter((parameter) => parameter !== '...')
    .map((parameter) => {
      const words = parameter.split(' ');

      return `${words[0] ?? ''} ${words.at(-1) ?? ''}`;
    });
};

const place = String.raw`(?:\*\s*)*(?:\([^()]*(?:\([^()]*\)[^()]*)*\)|[A-Za-z_]\w*(?:\([^()]*(?:\([^()]*\)[^()]*)*\))?)(?:\s*(?:->|\.)\s*[A-Za-z_]\w*|\[[^[\]]*(?:\[[^[\]]*\][^[\]]*)*\])*`;

const placeBefore = new RegExp(`${place}$`, 'u');

const placeAfter = new RegExp(`^${place}`, 'u');

/** What an assignment, or a `++`, writes to, as the source spells it. */
export const assignmentTarget = (line: string, column: number): string | undefined => {
  const rest = line.slice(column - 1);
  const operator = assignmentOperators.find((candidate) => rest.startsWith(candidate));

  if (column < 1 || operator === undefined || rest.startsWith('==')) return undefined;

  const isStep = operator === '++' || operator === '--';

  const target =
    placeBefore.exec(line.slice(0, column - 1).trimEnd())?.[0] ??
    (isStep ? placeAfter.exec(rest.slice(operator.length).trimStart())?.[0] : undefined);

  return target === undefined || target.length > maxTargetLength ? undefined : target;
};

const isTemporary = (name: string): boolean => /^%(?:tmp|agg\.|ref\.|cleanup\.)/u.test(name);

/** Rewrites one unit's IR so that it reports what it does to c/trace.c. */
export const instrument = (ir: string, options: Options): Unit => {
  const lines = ir.split('\n');
  const nodes = new Map<number, string>();
  const coverage = new Map<string, CoverageMap.FunctionCoverage>();
  const profileNames = new Map<string, string>();

  for (const line of lines) {
    if (line.startsWith('!')) {
      const equals = line.indexOf(' = ');
      const id = Number(line.slice(1, equals));

      if (equals > 0 && !Number.isNaN(id)) nodes.set(id, line);
    } else if (line.startsWith('@__profn_') || line.startsWith('@"__profn_')) {
      const match = profileNamePattern.exec(line);

      if (match !== null) profileNames.set((match[1] ?? '').replaceAll('"', ''), match[2] ?? '');
    } else {
      const record = CoverageMap.parseRecord(line);

      if (record !== undefined) coverage.set(record.key, record.coverage);
    }
  }

  const debug = DebugInfo.make(nodes);
  const output: Array<string> = [];
  const functions: Array<InstrumentedFunction> = [];
  const probeDeclarations = new Set<string>();
  let nextSite = 0;

  const rewriteFunction = (body: ReadonlyArray<string>): void => {
    const define = body[0] ?? '';
    const subprogramId = /!dbg !(\d+)/u.exec(define)?.[1];

    const subprogram =
      subprogramId === undefined ? undefined : debug.subprogram(Number(subprogramId));

    let profileName: string | undefined;
    let regionCount = 0;

    for (const line of body) {
      const match = line.includes('@llvm.instrprof.increment') ? incrementPattern.exec(line) : null;

      if (match !== null) {
        profileName = profileNames.get(match[2] ?? match[3] ?? '');
        regionCount = Number(match[4]);
        break;
      }
    }

    const record =
      profileName === undefined ? undefined : coverage.get(CoverageMap.nameKey(profileName));

    const detail =
      subprogram === undefined || record === undefined
        ? 'Nothing'
        : options.detailOf(subprogram.file, subprogram.name);

    const isTrivialInline = subprogram?.file.endsWith('.h') === true && regionCount === 1;

    if (
      subprogram === undefined ||
      record === undefined ||
      detail === 'Nothing' ||
      isTrivialInline
    ) {
      for (const line of body) if (!line.includes('@llvm.instrprof.')) output.push(line);

      return;
    }

    const base = nextSite;
    const exitSite = base + regionCount;

    const kinds: Array<Site.KindCode> = Array.from({ length: regionCount }, (_, index) =>
      index === 0 ? 'e' : 'r'
    );

    kinds.push('x');
    const values: Array<ValueSite> = [];
    const comparisons: Array<ComparisonSite> = [];
    const source = options.sourceLines(subprogram.file);
    const variables = new Map<string, DebugInfo.Variable>();
    const allocas = new Set<string>();
    const hasSetjmp = body.some((line) => setjmpPattern.test(line));
    const typeOfValue = new Map<string, DebugInfo.CType>();
    const typeAtAddress = new Map<string, DebugInfo.CType>();
    const parameters = parametersOf(define);
    const probe = options.probes.get(subprogram.name);
    let nextValue = 0;
    let hasEntered = false;
    const parameterValues: Array<string> = [];

    for (const line of body) {
      const declared = line.startsWith('    #dbg_declare') ? declarePattern.exec(line) : null;

      if (declared !== null) {
        const variable = debug.variable(Number(declared[2]));

        if (variable !== undefined) {
          variables.set(declared[1] ?? '', variable);
          typeAtAddress.set(declared[1] ?? '', variable.type);
        }

        continue;
      }

      const alloca = line.includes(' = alloca ') ? allocaPattern.exec(line) : null;

      if (alloca !== null) allocas.add(alloca[1] ?? '');
    }

    const siteOf = (kind: Site.KindCode): number => {
      kinds.push(kind);

      return base + kinds.length - 1;
    };

    const typeAt = (address: string): DebugInfo.CType | undefined => {
      const target = typeOfValue.get(address)?.target;

      return typeAtAddress.get(address) ?? (target === undefined ? undefined : debug.type(target));
    };

    // WARNING: clang leaves the address of a union's member out, as it is that of the union.
    const memberOfUnion = (
      holder: DebugInfo.CType | undefined,
      assigned: string
    ): DebugInfo.CType | undefined => {
      const member = /(?:->|\.)(\w+)$/u.exec(assigned)?.[1];

      return holder?.struct === undefined || holder.isPointer || member === undefined
        ? undefined
        : debug.member(holder.struct, member, 0);
    };

    const temporary = (): string => {
      nextValue += 1;

      return `%wtpg${nextValue}`;
    };

    const widen = (
      type: string,
      value: string,
      isSigned: boolean,
      emit: (line: string) => void
    ): readonly [type: 'i32' | 'i64' | 'f64', operand: string] | undefined => {
      if (type === 'i32') return ['i32', value];

      if (type === 'i64') return ['i64', value];

      if (type === 'double') return ['f64', value];
      const name = temporary();

      switch (type) {
        case 'i1':
        case 'i8':
        case 'i16':
          emit(
            `  ${name} = ${isSigned && type !== 'i1' ? 'sext' : 'zext'} ${type} ${value} to i32`
          );

          return ['i32', name];
        case 'float':
          emit(`  ${name} = fpext float ${value} to double`);

          return ['f64', name];
        case 'ptr':
          emit(`  ${name} = ptrtoint ptr ${value} to i32`);

          return ['i32', name];
        default:
          return undefined;
      }
    };

    const llvmType = { i32: 'i32', i64: 'i64', f64: 'double' } as const;

    const logValue = (
      type: string,
      value: string,
      described: Omit<ValueSite, 'site'>,
      ctype: DebugInfo.CType | undefined,
      emit: (line: string) => void
    ): void => {
      const widened = widen(type, value, ctype?.isUnsigned !== true, emit);

      if (widened === undefined) return;
      const [width, operand] = widened;

      const site = siteOf(
        ctype?.isBoolean === true ? 'b' : valueKinds[width][signOf(ctype?.isUnsigned)]
      );

      values.push({ ...described, site: site - base });
      emit(`  call void @wtpg_value_${width}(i32 wtpg:${site}, ${llvmType[width]} ${operand})`);
    };

    const emitBody = (line: string): void => {
      output.push(line);
    };

    const rewriteLine = (line: string): void => {
      if (line.startsWith('  call void @llvm.instrprof.')) {
        const match = incrementPattern.exec(line);

        if (match === null) return;
        const region = Number(match[5]);

        if (match[1] !== undefined) {
          output.push(
            `  call void @wtpg_region_if(i32 wtpg:${base + region}, i64 ${match[6] ?? '1'})`
          );

          return;
        }

        if (region !== 0) {
          output.push(`  call void @wtpg_region(i32 wtpg:${base + region})`);

          return;
        }

        output.push(`  call void @wtpg_enter(i32 wtpg:${base})`);
        hasEntered = true;
        output.push(...parameterValues);

        if (hasSetjmp) {
          const depth = temporary();

          output.push(
            `  ${depthSlot} = alloca i32, align 4`,
            `  ${depth} = call i32 @wtpg_depth()`,
            `  store volatile i32 ${depth}, ptr ${depthSlot}, align 4`
          );
        }

        if (probe?.before === true) {
          output.push(`  call void @wtpg_before_${subprogram.name}(${parameters.join(', ')})`);
          probeDeclarations.add(
            `declare void @wtpg_before_${subprogram.name}(${typesOf(parameters).join(', ')})`
          );
        }

        return;
      }

      if (line.startsWith('  ret ')) {
        const match = returnPattern.exec(line);
        const type = match?.[1];
        const value = match?.[2];

        if (probe?.after === true) {
          const passed =
            type === undefined || value === undefined
              ? parameters
              : [`${type} ${value}`, ...parameters];

          output.push(`  call void @wtpg_after_${subprogram.name}(${passed.join(', ')})`);
          probeDeclarations.add(
            `declare void @wtpg_after_${subprogram.name}(${typesOf(passed).join(', ')})`
          );
        }

        const widened =
          type === undefined || value === undefined
            ? undefined
            : widen(type, value, subprogram.returnType?.isUnsigned !== true, emitBody);

        if (widened === undefined) output.push(`  call void @wtpg_exit(i32 wtpg:${exitSite})`);
        else {
          const [width, operand] = widened;
          const { returnType } = subprogram;

          kinds[regionCount] =
            type === 'ptr'
              ? 'P'
              : type === 'i1' || returnType?.isBoolean === true
                ? 'B'
                : exitKinds[width][signOf(returnType?.isUnsigned)];
          output.push(
            `  call void @wtpg_exit_${width}(i32 wtpg:${exitSite}, ${llvmType[width]} ${operand})`
          );
        }

        output.push(line);

        return;
      }

      output.push(line);

      if (line.includes('setjmp(')) {
        const match = setjmpPattern.exec(line);

        if (match !== null) {
          const depth = temporary();

          output.push(
            `  ${depth} = load volatile i32, ptr ${depthSlot}, align 4`,
            `  call void @wtpg_setjmp(i32 ${depth}, i32 ${match[1] ?? '0'})`
          );
        }

        return;
      }

      if (detail !== 'Everything') return;

      if (line.includes(' = load ')) {
        const [, result = '', address = ''] = loadPattern.exec(line) ?? [];
        const type = typeAt(address);

        if (type !== undefined) typeOfValue.set(result, type);

        return;
      }

      if (line.includes(' = getelementptr ')) {
        const element = elementPattern.exec(line);

        if (element !== null) {
          const [, result = '', step = '', holder = ''] = element;
          const type = typeOfValue.get(holder);

          if (type !== undefined && step.endsWith('.ptr')) typeOfValue.set(result, type);
          else {
            const target = (type ?? typeAtAddress.get(holder))?.target;

            if (target !== undefined) typeAtAddress.set(result, debug.type(target));
          }

          return;
        }

        const [, address = '', name = '', holder = '', offset = '0'] =
          memberPattern.exec(line) ?? [];

        const struct = (typeOfValue.get(holder) ?? typeAtAddress.get(holder))?.struct;

        if (struct === undefined) return;

        const type = memberNames(name)
          .map((candidate) => debug.member(struct, candidate, Number(offset)))
          .find((candidate) => candidate !== undefined);

        if (type !== undefined) typeAtAddress.set(address, type);

        return;
      }

      if (line.startsWith('  store ')) {
        const match = storePattern.exec(line);

        if (match === null) return;
        const [, type = '', value = '', target = '', locationId] = match;
        const variable = variables.get(target);

        if (type === 'ptr') return;

        if (variable !== undefined && allocas.has(target)) {
          const location =
            locationId === undefined ? undefined : debug.location(Number(locationId));

          const isArgument = variable.isParameter && !hasEntered;

          if (!isArgument && location === undefined) return;
          logValue(
            type,
            value,
            {
              name: variable.name,
              type: variable.type.name,
              enumName: variable.type.enumName,
              line: location?.line ?? subprogram.line,
              column: location?.column ?? 0,
              isParameter: isArgument,
            },
            variable.type,
            isArgument ? (added) => parameterValues.push(added) : emitBody
          );

          return;
        }

        if (allocas.has(target) || isTemporary(target) || locationId === undefined) return;

        const location = debug.location(Number(locationId));

        const name =
          location === undefined
            ? undefined
            : assignmentTarget(source[location.line - 1] ?? '', location.column);

        if (location === undefined || name === undefined) return;

        const known = memberOfUnion(typeAt(target), name) ?? typeAt(target);
        // WARNING: C can cast a pointer without a trace here, but not to something that this fits.
        const ctype = known?.bits === storeBits.get(type) ? known : undefined;
        const isFloat = type === 'double' || type === 'float';

        logValue(
          type,
          value,
          {
            name,
            type: ctype?.name ?? (isFloat ? 'double' : unknownType),
            enumName: ctype?.enumName,
            line: location.line,
            column: location.column,
            isParameter: false,
          },
          ctype,
          emitBody
        );

        return;
      }

      if (line.includes('cmp ')) {
        const match = comparePattern.exec(line);

        if (match === null) return;
        const [, result = '', family, predicate = '', type = '', left = '', right = '', id] = match;

        if (result.startsWith('%tobool')) return;
        const location = debug.location(Number(id));
        const operator = source[(location?.line ?? 0) - 1]?.[(location?.column ?? 0) - 1];

        if (location === undefined || operator === undefined || !'<>=!'.includes(operator)) return;

        const isUnsigned =
          family === 'i' &&
          (predicate.startsWith('u') ||
            (!predicate.startsWith('s') &&
              [left, right].some((operand) => typeOfValue.get(operand)?.isUnsigned === true)));

        const widenedLeft = widen(type, left, !isUnsigned, emitBody);
        const widenedRight = widen(type, right, !isUnsigned, emitBody);

        if (widenedLeft === undefined || widenedRight === undefined) return;
        const [width, leftOperand] = widenedLeft;
        const site = siteOf(comparisonKinds[width][signOf(isUnsigned)]);

        comparisons.push({
          site: site - base,
          line: location.line,
          column: location.column,
        });
        output.push(
          `  call void @wtpg_compare_${width}(i32 wtpg:${site}, ${llvmType[width]} ${leftOperand}, ${llvmType[width]} ${widenedRight[1]})`
        );
      }
    };

    for (const line of body) {
      // WARNING: a switch ends its block, so its value has to be logged ahead of it.
      if (detail === 'Everything' && line.startsWith('  switch ')) {
        const match = switchPattern.exec(line);

        const location = body
          .slice(body.indexOf(line), body.indexOf(line) + maxSwitchLines)
          .find((candidate) => candidate.startsWith('  ], !dbg !'));

        const position =
          location === undefined ? undefined : debug.location(Number(location.slice(11)));

        const operand = match?.[2] ?? '';

        if (match !== null && position !== undefined && !operand.startsWith('%cleanup')) {
          const text = source[position.line - 1] ?? '';

          logValue(
            match[1] ?? 'i32',
            operand,
            {
              name: 'switch',
              type: 'int',
              enumName: text.includes('nodeTag(') ? 'NodeTag' : undefined,
              line: position.line,
              column: position.column,
              isParameter: false,
            },
            undefined,
            emitBody
          );
        }
      }

      rewriteLine(line);
    }

    nextSite = base + kinds.length;
    functions.push({
      name: subprogram.name,
      file: subprogram.file,
      line: subprogram.line,
      coverage: record,
      siteKinds: kinds.join(''),
      values,
      comparisons,
    });
  };

  let body: Array<string> | undefined;

  for (const line of lines) {
    if (body !== undefined) {
      body.push(line);

      if (line === '}') {
        rewriteFunction(body);
        body = undefined;
      }

      continue;
    }

    if (line.startsWith('define ')) {
      body = [line];
      continue;
    }

    if (isCoverageData(line)) continue;
    output.push(line.startsWith('@llvm.used') ? withoutCoverageData(line) : line);
  }

  return {
    ir: [
      ...output,
      // WARNING: driver.c calls some of these itself, and a second declaration is an error.
      ...declarations.filter((declaration) => !isDeclared(ir, declaration)),
      ...probeDeclarations,
      '',
    ].join('\n'),
    siteCount: nextSite,
    functions,
    enums: debug.enumerators(),
  };
};

/** SYNC: packages/site/src/lib/code/Values.ts leaves values of this type out. */
const unknownType = 'unknown';

// WARNING: clang numbers names that it uses again, so `t_infomask2168` is `t_infomask2`.
const memberNames = (name: string): ReadonlyArray<string> => {
  const digits = /\d*$/u.exec(name)?.[0].length ?? 0;

  return Array.from({ length: digits + 1 }, (_, count) => name.slice(0, name.length - count));
};

const depthSlot = '%wtpg_depth';

const maxSwitchLines = 2000;

const isDeclared = (ir: string, declaration: string): boolean =>
  new RegExp(`^declare .*${/@\w+/u.exec(declaration)?.[0] ?? ''}\\(`, 'mu').test(ir);

const typesOf = (parameters: ReadonlyArray<string>): ReadonlyArray<string> =>
  parameters.map((parameter) => parameter.split(' ')[0] ?? '');

const isCoverageData = (line: string): boolean =>
  line.startsWith('@__covrec_') ||
  line.startsWith('$__covrec_') ||
  line.startsWith('@__llvm_coverage_') ||
  line.startsWith('declare void @llvm.instrprof.');

const withoutCoverageData = (line: string): string => {
  const open = line.indexOf('] [');
  const close = line.lastIndexOf(']');

  const kept = line
    .slice(open + 3, close)
    .split(', ')
    .filter((item) => !item.includes('@__covrec_') && !item.includes('@__llvm_coverage_'));

  return kept.length === 0
    ? ''
    : `@llvm.used = appending global [${kept.length} x ptr] [${kept.join(', ')}]${line.slice(close + 1)}`;
};
