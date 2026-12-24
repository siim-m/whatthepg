const semicolonHidingPattern =
  /'(?:[^']|'')*'|"(?:[^"]|"")*"|(\$[A-Za-z_]*\$)[\s\S]*?\1|--[^\n]*|\/\*[\s\S]*?\*\//gu;

const blank = (text: string): string => ' '.repeat(text.length);

/** Splits SQL into its statements at the semicolons between them. */
export const split = (sql: string): ReadonlyArray<string> => {
  const outline = sql.replaceAll(semicolonHidingPattern, blank);
  const statements: Array<string> = [];
  let start = 0;

  for (let at = 0; at <= outline.length; at += 1) {
    if (at < outline.length && outline[at] !== ';') continue;

    if (outline.slice(start, at).trim() !== '') statements.push(sql.slice(start, at).trim());

    start = at + 1;
  }

  return statements;
};

/** Whether running the statement again leaves everything as it was, so that it can warm the caches. */
export const isRepeatable = (statement: string): boolean =>
  /^\s*(?:select|with|table|values|explain|execute|show)\b/iu.test(statement) &&
  !/\b(?:insert|update|delete|merge)\b/iu.test(statement.replaceAll(semicolonHidingPattern, blank));
