import * as Predicate from 'effect/Predicate';
import * as Schema from 'effect/Schema';
import type { CreateModule } from './Postgres.ts';

const isCreateModule = (value: unknown): value is CreateModule => Predicate.isFunction(value);

const EmscriptenModule = Schema.Struct({
  default: Schema.declare(isCreateModule, { identifier: 'CreateModule' }),
});

/** Loads the JavaScript that Emscripten writes next to postgres.wasm. */
export const loadModule = async (path: string): Promise<CreateModule> => {
  const loaded: unknown = await import(/* @vite-ignore */ path);

  return Schema.decodeUnknownSync(EmscriptenModule)(loaded).default;
};
