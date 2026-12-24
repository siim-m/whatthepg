import * as Base64Url from 'effect/encoding/Base64Url';
import * as Result from 'effect/Result';
import * as Schema from 'effect/Schema';
import type { Queries } from './Trial.ts';

const Shared = Schema.fromJsonString(Schema.Struct({ a: Schema.String, b: Schema.String }));

const prefix = '#try=';

/** Writes the queries into the part of a link after `#`, which browsers keep to themselves. */
export const toHash = ({ a, b }: Queries): string =>
  prefix + Base64Url.encode(Schema.encodeSync(Shared)({ a, b }));

export const isShared = (hash: string): boolean => hash.startsWith(prefix);

/** The queries in a link, `Damaged` if they can't be read, or undefined if it holds none. */
export const fromHash = (hash: string): Queries | 'Damaged' | undefined => {
  if (!isShared(hash)) return undefined;

  // WARNING: programs that turn text into links often take the bracket or full stop after it along.
  const encoded = /^[\w-]*/u.exec(hash.slice(prefix.length))?.[0] ?? '';

  return Base64Url.decodeString(encoded).pipe(
    Result.flatMap(Schema.decodeResult(Shared)),
    Result.getOrElse(() => 'Damaged' as const)
  );
};
