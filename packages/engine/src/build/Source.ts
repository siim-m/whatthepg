import * as Crypto from 'node:crypto';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import { sourceRoot, workRoot } from './Paths.ts';
import { run } from './Run.ts';

export const version = '19.0';

const url = `https://ftp.postgresql.org/pub/source/v${version}/postgresql-${version}.tar.bz2`;

/** SOURCE: postgresql-19.0.tar.bz2.sha256, which postgresql.org publishes beside the release. */
const checksum = 'a89fd70efbad6a08c7dbed8d4872e3af30170d9e5ca9dc7906523be95b4e692d';

export class WrongChecksum extends Schema.TaggedError<
  WrongChecksum,
  { readonly brand: unique symbol }
>()('WrongChecksum', { url: Schema.String, found: Schema.String }) {}

/** Fetches the release from postgresql.org, checks it against the published checksum and unpacks it. */
export const fetchSource = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  if (yield* files.exists(`${sourceRoot}/configure`)) return;

  const archive = `${workRoot}/postgresql-${version}.tar.bz2`;

  yield* files.makeDirectory(workRoot, { recursive: true });

  if (!(yield* files.exists(archive))) {
    yield* run(['curl', '--fail', '--silent', '--location', '--output', archive, url]);
  }

  const found = Crypto.createHash('sha256')
    .update(yield* files.readFile(archive))
    .digest('hex');

  if (found !== checksum) return yield* WrongChecksum.make({ url, found });

  yield* files.makeDirectory(sourceRoot, { recursive: true });
  yield* run(['tar', 'xjf', archive, '--strip-components=1', '-C', sourceRoot]);
});
