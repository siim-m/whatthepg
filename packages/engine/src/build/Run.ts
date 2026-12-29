import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import { ChildProcess } from 'effect/process';
import * as Schema from 'effect/Schema';
import * as Stream from 'effect/Stream';

const maxErrorLength = 6000;

export class CommandFailed extends Schema.TaggedError<
  CommandFailed,
  { readonly brand: unique symbol }
>()('CommandFailed', { command: Schema.String, output: Schema.String }) {}

export interface RunOptions {
  /** Where the command runs; by default, where the build itself does. */
  readonly directory?: string;
  readonly environment?: Readonly<Record<string, string>>;
  readonly isLogged?: boolean;
}

export const run = Effect.fnUntraced(function* (
  words: ReadonlyArray<string>,
  options: RunOptions = {}
) {
  const [command = '', ...rest] = words;
  const { directory = process.cwd() } = options;

  if (options.isLogged === true) {
    yield* Effect.log(`${directory} $ ${words.join(' ')}`);
  }

  return yield* Effect.scoped(
    Effect.gen(function* () {
      const handle = yield* ChildProcess.make(command, rest, {
        cwd: directory,
        env: options.environment ?? {},
        extendEnv: true,
      });

      const output = yield* handle.all.pipe(Stream.decodeText(), Stream.mkString);
      const code = yield* handle.exitCode;

      if (code !== 0) {
        return yield* CommandFailed.make({
          command: words.join(' ').slice(0, maxErrorLength),
          output: output.slice(-maxErrorLength),
        });
      }

      return output;
    })
  );
});

/** Makes coverage count lines of the C that bison and flex write, not of the grammar files they came from. */
export const blankLineDirectives = (directory: string) =>
  run([
    'find',
    directory,
    '-name',
    '*.c',
    '-exec',
    'sed',
    '--in-place',
    's/^#line .*$//',
    '{}',
    '+',
  ]);

export const step = <A, E, R>(
  title: string,
  effect: Effect.Effect<A, E, R>
): Effect.Effect<A, E, R> =>
  effect.pipe(
    Effect.timed,
    Effect.tap(([duration]) =>
      Effect.log(`${title} (${Duration.toSeconds(duration).toFixed(1)} s)`)
    ),
    Effect.map(([, result]) => result)
  );

export const reportFailure = <A, E extends { readonly _tag: string }, R>(
  effect: Effect.Effect<A, E | CommandFailed, R>
) =>
  effect.pipe(
    Effect.tapError((error) =>
      Schema.is(CommandFailed)(error)
        ? Effect.logError(`${error.command}
${error.output}`)
        : Effect.void
    )
  );
