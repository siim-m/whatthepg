import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import { ChildProcess } from 'effect/process';
import * as Schema from 'effect/Schema';
import * as Stream from 'effect/Stream';

const maxErrorLength = 6000;

export class CommandFailed extends Schema.TaggedError<
  CommandFailed,
  { readonly brand: unique symbol }
>()('CommandFailed', {
  command: Schema.String,
  directory: Schema.String,
  code: Schema.Int,
  output: Schema.String,
}) {}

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
          directory,
          code,
          output: output.slice(-maxErrorLength),
        });
      }

      return output;
    })
  );
});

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
        ? Effect.logError(`${error.directory} $ ${error.command}
ended with code ${error.code}
${error.output}`)
        : Effect.void
    )
  );
