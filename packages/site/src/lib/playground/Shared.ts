import * as Base64Url from 'effect/encoding/Base64Url';
import * as Result from 'effect/Result';
import * as Schema from 'effect/Schema';

const Shared = Schema.fromJsonString(Schema.Struct({ a: Schema.String, b: Schema.String }));

export type Shared = typeof Shared.Type;

const prefix = '#try=';

/** Writes the queries into the part of a link after `#`, which browsers keep to themselves. */
export const toHash = (shared: Shared): string => {
  return prefix + Base64Url.encode(Schema.encodeSync(Shared)(shared));
};

export const fromHash = (hash: string): Shared | undefined => {
  if (!hash.startsWith(prefix)) return undefined;

  return Base64Url.decodeString(hash.slice(prefix.length)).pipe(
    Result.flatMap(Schema.decodeResult(Shared)),
    Result.getOrUndefined
  );
};
