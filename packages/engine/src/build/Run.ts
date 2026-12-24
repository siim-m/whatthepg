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
  readonly directory?: string;
  readonly environment?: Readonly<Record<string, string>>;
}

/** Runs a program and returns what it printed; fails with that output if it exits with an error. */
export const run = Effect.fnUntraced(function* (
  words: ReadonlyArray<string>,
  options: RunOptions = {}
) {
  const [command = '', ...rest] = words;

  return yield* Effect.scoped(
    Effect.gen(function* () {
      const handle = yield* ChildProcess.make(command, rest, {
        ...(options.directory === undefined ? {} : { cwd: options.directory }),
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

/**
 * Blanks what bison and flex write to point the compiler back at their grammar files, whose line
 * numbers coverage doesn't follow.
 */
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

/** Logs a step of the build and how long it took. */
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

/** Prints a failed command with its output before the program ends. */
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
