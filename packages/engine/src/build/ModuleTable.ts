/** Loadable modules that the build links into the server. */
export const modules = [
  { name: 'plpgsql', directory: 'src/pl/plpgsql/src', isExtension: true },
  { name: 'pageinspect', directory: 'contrib/pageinspect', isExtension: true },
  { name: 'pg_trgm', directory: 'contrib/pg_trgm', isExtension: true },
  { name: 'dict_snowball', directory: 'src/backend/snowball', isExtension: false },
] as const;

const entryPoints = ['Pg_magic_func', '_PG_init'];

/** Keeps the entry points that every module names alike from clashing in one program. */
export const renameFlags = (module: string): ReadonlyArray<string> =>
  entryPoints.map((symbol) => `-D${symbol}=${module}_${symbol}`);

/** Writes the C table that c/modules.c looks names up in, in place of a dynamic linker. */
export const moduleTable = (
  loaded: ReadonlyArray<{ readonly name: string; readonly functions: ReadonlyArray<string> }>
): string => {
  const rows = loaded.flatMap(({ name, functions }) => [
    ...entryPoints.map((symbol) => [symbol, `${name}_${symbol}`, name] as const),
    ...functions.flatMap((symbol) => [
      [symbol, symbol, name] as const,
      [`pg_finfo_${symbol}`, `pg_finfo_${symbol}`, name] as const,
    ]),
  ]);

  return [
    ...rows.map(([, address]) => `extern void ${address}(void) __attribute__((weak));`),
    `static const char *const modules[] = {${loaded.map(({ name }) => `"${name}"`).join(', ')}};`,
    'static const Symbol symbols[] = {',
    ...rows.map(([symbol, address, name]) => `\t{"${name}", "${symbol}", (void *) ${address}},`),
    '};',
    '',
  ].join('\n');
};
