import { posix as path } from 'node:path';

export interface Compile {
  readonly directory: string;
  readonly source: string;
  readonly object: string;
  /** The flags that decide what the code means: include paths, defines and dialect. */
  readonly flags: ReadonlyArray<string>;
}

export interface Program {
  readonly output: string;
  /** Object files named in the link command, by absolute path. */
  readonly objects: ReadonlyArray<string>;
  /** Object files inside the libraries it links, which a linker takes only as it needs them. */
  readonly libraryObjects: ReadonlyArray<string>;
}

export interface CommandLog {
  readonly compiles: ReadonlyMap<string, Compile>;
  readonly programs: ReadonlyMap<string, Program>;
}

const isReplayedFlag = (flag: string): boolean =>
  /^-(?:I|D|U|f|include)/u.test(flag) && !flag.startsWith('-fvisibility');

const sourceOf = (words: ReadonlyArray<string>): string | undefined =>
  words.find((word) => word.endsWith('.c'));

const outputOf = (words: ReadonlyArray<string>): string | undefined => {
  const index = words.indexOf('-o');

  return index === -1 ? undefined : words[index + 1];
};

/** Reads what capture-cc and capture-ar wrote while `make` ran. */
export const parse = (text: string): CommandLog => {
  const compiles = new Map<string, Compile>();
  const libraries = new Map<string, ReadonlyArray<string>>();
  const links: Array<{ readonly directory: string; readonly words: ReadonlyArray<string> }> = [];

  for (const line of text.split('\n')) {
    const [directory = '', ...words] = line.split('\t');

    if (words.length === 0) continue;

    if (words[0] === 'ar') {
      const [, , library = '', ...objects] = words;

      libraries.set(
        path.resolve(directory, library),
        objects.map((object) => path.resolve(directory, object))
      );
      continue;
    }

    const output = outputOf(words);

    if (output === undefined) continue;

    if (words.includes('-c')) {
      const source = sourceOf(words);

      if (source === undefined) continue;
      const object = path.resolve(directory, output);

      compiles.set(object, {
        directory,
        source: path.resolve(directory, source),
        object,
        flags: words.filter(isReplayedFlag),
      });
      continue;
    }

    links.push({ directory, words });
  }

  const programs = new Map<string, Program>();

  for (const { directory, words } of links) {
    const output = path.resolve(directory, outputOf(words) ?? '');
    const inputs = words.filter((word, index) => words[index - 1] !== '-o');

    const named = inputs
      .filter((word) => word.startsWith('-l'))
      .flatMap((word) => {
        const file = `lib${word.slice(2)}.a`;
        const library = [...libraries.keys()].find((key) => path.basename(key) === file);

        return library === undefined ? [] : [library];
      });

    const archives = inputs
      .filter((word) => word.endsWith('.a'))
      .map((word) => path.resolve(directory, word));

    programs.set(output, {
      output,
      objects: inputs
        .filter((word) => word.endsWith('.o'))
        .map((word) => path.resolve(directory, word)),
      libraryObjects: [...new Set([...archives, ...named])].flatMap(
        (library) => libraries.get(library) ?? []
      ),
    });
  }

  return { compiles, programs };
};

export const programOf = (log: CommandLog, output: string): Program => {
  const program = log.programs.get(output);

  if (program === undefined) throw new Error(`The makefiles never linked ${output}`);

  return program;
};

export const compileOf = (log: CommandLog, object: string): Compile => {
  const compile = log.compiles.get(object);

  if (compile === undefined) throw new Error(`The makefiles never compiled ${object}`);

  return compile;
};
