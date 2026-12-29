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
}) {
  override get message(): string {
    return `${this.directory} $ ${this.command}\nended with code ${this.code}\n${this.output}`;
  }
}

export interface RunOptions {
  /** Where the command runs; by default, where the build itself does. */
  readonly directory?: string;
  readonly environment?: Readonly<Record<string, string>>;
  readonly isLogged?: boolean;
}

const textOf = <E, R>(bytes: Stream.Stream<Uint8Array, E, R>) =>
  bytes.pipe(Stream.decodeText(), Stream.mkString);

/** Runs a command and gives back what it wrote to its standard output. */
export const run = Effect.fnUntraced(function* (
  words: ReadonlyArray<string>,
  { directory = process.cwd(), environment = {}, isLogged = false }: RunOptions = {}
) {
  const [command = '', ...rest] = words;

  if (isLogged) yield* Effect.log(`${directory} $ ${words.join(' ')}`);

  const handle = yield* ChildProcess.make(command, rest, {
    cwd: directory,
    env: environment,
    extendEnv: true,
    stdin: 'ignore',
  });

  const [output, errors, code] = yield* Effect.all(
    [textOf(handle.stdout), textOf(handle.stderr), handle.exitCode],
    { concurrency: 'unbounded' }
  );

  if (code !== 0) {
    return yield* CommandFailed.make({
      command: words.join(' ').slice(0, maxErrorLength),
      directory,
      code,
      output: `${output}${errors}`.slice(-maxErrorLength),
    });
  }

  return output;
}, Effect.scoped);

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
