/** Reads LLVM debug metadata (`!12 = !DILocation(...)`) on demand. */
export interface DebugInfo {
  readonly location: (id: number) => { readonly line: number; readonly column: number } | undefined;
  readonly variable: (id: number) => Variable | undefined;
  readonly subprogram: (id: number) => Subprogram | undefined;
  readonly enumerators: () => ReadonlyMap<string, ReadonlyArray<readonly [number, string]>>;
}

export interface CType {
  /** The type as C code names it, such as `Cost` or `Path *`. */
  readonly name: string;
  /** The enum to look values up in, if it is one. */
  readonly enumName: string | undefined;
  readonly isBoolean: boolean;
  readonly isUnsigned: boolean;
}

export interface Variable {
  readonly name: string;
  readonly isParameter: boolean;
  readonly type: CType;
}

export interface Subprogram {
  readonly name: string;
  readonly file: string;
  readonly line: number;
  readonly returnType: CType | undefined;
}

const fieldPatterns = new Map<string, RegExp>();

const field = (text: string, name: string): string | undefined => {
  let pattern = fieldPatterns.get(name);

  if (pattern === undefined) {
    pattern = new RegExp(`[( ]${name}: ("[^"]*"|![0-9]+|[A-Za-z0-9_]+)`, 'u');
    fieldPatterns.set(name, pattern);
  }

  return pattern.exec(text)?.[1];
};

const stringField = (text: string, name: string): string | undefined =>
  field(text, name)?.replaceAll('"', '');

const referenceField = (text: string, name: string): number | undefined => {
  const value = field(text, name);

  return value?.startsWith('!') === true ? Number(value.slice(1)) : undefined;
};

const numberField = (text: string, name: string): number | undefined => {
  const value = field(text, name);

  return value === undefined ? undefined : Number(value);
};

const unknownType: CType = {
  name: 'void',
  enumName: undefined,
  isBoolean: false,
  isUnsigned: false,
};

const maxTypeDepth = 12;

const enumAwaitingTypedef = '(anonymous)';

const locationPattern = /line: (\d+)(?:, column: (\d+))?/u;

export const make = (nodes: ReadonlyMap<number, string>): DebugInfo => {
  const types = new Map<number, CType>();

  const resolveType = (id: number | undefined, depth: number): CType => {
    if (id === undefined || depth > maxTypeDepth) return unknownType;
    const known = types.get(id);

    if (known !== undefined) return known;
    const text = nodes.get(id) ?? '';
    const name = stringField(text, 'name');
    const base = (): CType => resolveType(referenceField(text, 'baseType'), depth + 1);
    let type = unknownType;

    if (text.includes('DIBasicType')) {
      const encoding = field(text, 'encoding') ?? '';

      type = {
        name: name ?? 'void',
        enumName: undefined,
        isBoolean: encoding === 'DW_ATE_boolean',
        isUnsigned: encoding.includes('unsigned'),
      };
    } else if (text.includes('DW_TAG_enumeration_type')) {
      type = {
        ...unknownType,
        name: name ?? 'enum',
        enumName: name ?? enumAwaitingTypedef,
        isUnsigned: true,
      };
    } else if (text.includes('DW_TAG_pointer_type')) {
      type = { ...unknownType, name: `${base().name} *`.replace('* *', '**') };
    } else if (text.includes('DW_TAG_typedef')) {
      const inner = base();

      type = {
        ...inner,
        name: name ?? inner.name,
        enumName: inner.enumName === enumAwaitingTypedef ? name : inner.enumName,
      };
    } else if (text.includes('DIDerivedType')) type = base();
    else if (text.includes('DICompositeType')) type = { ...unknownType, name: name ?? 'struct' };
    types.set(id, type);

    return type;
  };

  const listItems = (id: number | undefined): ReadonlyArray<number | undefined> => {
    const text = id === undefined ? undefined : nodes.get(id);

    if (text === undefined) return [];

    return text
      .slice(text.indexOf('{') + 1, text.lastIndexOf('}'))
      .split(', ')
      .map((item) => (item.startsWith('!') ? Number(item.slice(1)) : undefined));
  };

  const enumeratorsOf = (definition: string): ReadonlyArray<readonly [number, string]> =>
    listItems(referenceField(definition, 'elements')).flatMap((item) => {
      const text = item === undefined ? undefined : nodes.get(item);
      const label = text === undefined ? undefined : stringField(text, 'name');
      const value = text === undefined ? null : /value: (-?\d+)/u.exec(text);

      return label === undefined || value === null ? [] : [[Number(value[1]), label]];
    });

  return {
    location: (id) => {
      const match = locationPattern.exec(nodes.get(id) ?? '');

      return match === null ? undefined : { line: Number(match[1]), column: Number(match[2] ?? 0) };
    },
    variable: (id) => {
      const text = nodes.get(id);
      const name = text === undefined ? undefined : stringField(text, 'name');

      if (text === undefined || name === undefined) return undefined;

      return {
        name,
        isParameter: field(text, 'arg') !== undefined,
        type: resolveType(referenceField(text, 'type'), 0),
      };
    },
    subprogram: (id) => {
      const text = nodes.get(id);
      const file = text === undefined ? undefined : referenceField(text, 'file');
      const fileText = file === undefined ? undefined : nodes.get(file);

      if (text === undefined || fileText === undefined) return undefined;
      const fileName = stringField(fileText, 'filename') ?? '';
      const directory = stringField(fileText, 'directory') ?? '';
      const signature = referenceField(text, 'type');
      const signatureText = signature === undefined ? undefined : nodes.get(signature);

      const returnTypeId =
        signatureText === undefined
          ? undefined
          : listItems(referenceField(signatureText, 'types'))[0];

      return {
        name: stringField(text, 'name') ?? '',
        file: fileName.startsWith('/') ? fileName : `${directory}/${fileName}`,
        line: numberField(text, 'line') ?? 0,
        returnType: returnTypeId === undefined ? undefined : resolveType(returnTypeId, 0),
      };
    },
    enumerators: () => {
      const enums = new Map<string, ReadonlyArray<readonly [number, string]>>();

      for (const text of nodes.values()) {
        const isTypedef = text.includes('DW_TAG_typedef');

        if (!isTypedef && !text.includes('DW_TAG_enumeration_type')) continue;
        const name = stringField(text, 'name');
        const base = isTypedef ? referenceField(text, 'baseType') : undefined;
        const definition = isTypedef ? nodes.get(base ?? -1) : text;

        if (name === undefined || definition?.includes('DW_TAG_enumeration_type') !== true) {
          continue;
        }

        enums.set(name, enumeratorsOf(definition));
      }

      return enums;
    },
  };
};
